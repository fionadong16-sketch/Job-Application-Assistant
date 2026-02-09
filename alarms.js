// background/alarms.js - Reminder system with EMAIL notifications

// EmailJS configuration (free tier: 200 emails/month)
const EMAILJS_SERVICE_ID = ''; // User sets in settings
const EMAILJS_TEMPLATE_ID = ''; // User sets in settings  
const EMAILJS_PUBLIC_KEY = ''; // User sets in settings

// Create a reminder for a job
export async function createReminder(jobId, reminderDate, message, contacts = []) {
  const alarmName = `reminder_${jobId}`;
  const when = new Date(reminderDate).getTime();
  
  // Validate date is in the future
  if (when <= Date.now()) {
    throw new Error('Reminder date must be in the future');
  }
  
  // Create the alarm (still need this to trigger the email)
  await chrome.alarms.create(alarmName, { when });
  
  // Store reminder details including contacts to follow up with
  const { reminders = {} } = await chrome.storage.local.get('reminders');
  reminders[alarmName] = {
    jobId,
    message,
    contacts, // Array of {name, role, linkedinUrl}
    scheduledFor: reminderDate
  };
  await chrome.storage.local.set({ reminders });
  
  return { success: true, alarmName, scheduledFor: reminderDate };
}

// Handle alarm when it fires - sends EMAIL
export async function handleAlarm(alarm) {
  if (!alarm.name.startsWith('reminder_')) return;
  
  const { reminders = {} } = await chrome.storage.local.get('reminders');
  const { settings = {} } = await chrome.storage.local.get('settings');
  const reminder = reminders[alarm.name];
  
  if (!reminder) {
    console.warn('Reminder data not found for alarm:', alarm.name);
    return;
  }
  
  // Get job details
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  const job = jobs.find(j => j.id === reminder.jobId);
  
  // Build contact list for email
  const contactList = reminder.contacts?.length > 0
    ? reminder.contacts.map(c => `• ${c.name} (${c.role || 'Team Member'})${c.linkedinUrl ? ` - ${c.linkedinUrl}` : ''}`).join('\n')
    : 'No specific contacts saved';
  
  // Send email notification
  try {
    await sendEmailReminder({
      userEmail: settings.userEmail,
      jobTitle: job?.title || 'Unknown Position',
      company: job?.company || 'Unknown Company',
      jobUrl: job?.url || '',
      contacts: contactList,
      customMessage: reminder.message,
      settings
    });
    console.log('Email reminder sent successfully');
  } catch (error) {
    console.error('Failed to send email reminder:', error);
    // Fallback to Chrome notification if email fails
    await chrome.notifications.create(alarm.name, {
      type: 'basic',
      iconUrl: '../icons/icon128.png',
      title: '📋 Job Follow-up Reminder (Email failed)',
      message: `Follow up on ${job?.title} at ${job?.company}`,
      priority: 2
    });
  }
  
  // Clean up reminder data
  delete reminders[alarm.name];
  await chrome.storage.local.set({ reminders });
}

// Send email using EmailJS
async function sendEmailReminder({ userEmail, jobTitle, company, jobUrl, contacts, customMessage, settings }) {
  if (!settings.emailjsPublicKey || !settings.emailjsServiceId || !settings.emailjsTemplateId) {
    throw new Error('EmailJS not configured. Please add your EmailJS credentials in settings.');
  }
  
  if (!userEmail) {
    throw new Error('User email not configured. Please add your email in settings.');
  }
  
  const templateParams = {
    to_email: userEmail,
    job_title: jobTitle,
    company_name: company,
    job_url: jobUrl,
    contacts_list: contacts,
    custom_message: customMessage || `Time to follow up on your application for ${jobTitle} at ${company}!`,
    reminder_date: new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })
  };
  
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      service_id: settings.emailjsServiceId,
      template_id: settings.emailjsTemplateId,
      user_id: settings.emailjsPublicKey,
      template_params: templateParams
    })
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`EmailJS error: ${error}`);
  }
  
  return { success: true };
}

// Alternative: Send via Gmail API (requires OAuth setup)
async function sendViaGmailAPI({ userEmail, subject, body, settings }) {
  // This requires more complex OAuth setup
  // Keeping as placeholder for future enhancement
  throw new Error('Gmail API not implemented. Please use EmailJS.');
}

// Get all active reminders
export async function getReminders() {
  const alarms = await chrome.alarms.getAll();
  const { reminders = {} } = await chrome.storage.local.get('reminders');
  
  return alarms
    .filter(a => a.name.startsWith('reminder_'))
    .map(alarm => ({
      ...reminders[alarm.name],
      alarmName: alarm.name,
      scheduledTime: alarm.scheduledTime
    }));
}

// Cancel a reminder
export async function cancelReminder(jobId) {
  const alarmName = `reminder_${jobId}`;
  await chrome.alarms.clear(alarmName);
  
  const { reminders = {} } = await chrome.storage.local.get('reminders');
  delete reminders[alarmName];
  await chrome.storage.local.set({ reminders });
  
  return { success: true };
}

// Quick reminder helpers
export function getReminderDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(9, 0, 0, 0); // 9 AM
  return date.toISOString();
}

// Test email configuration
export async function testEmailConfig() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  
  try {
    await sendEmailReminder({
      userEmail: settings.userEmail,
      jobTitle: 'Test Position',
      company: 'Test Company',
      jobUrl: 'https://example.com',
      contacts: '• John Doe (Hiring Manager)\n• Jane Smith (Recruiter)',
      customMessage: 'This is a test email from Job Tracker extension!',
      settings
    });
    return { success: true, message: 'Test email sent successfully!' };
  } catch (error) {
    return { success: false, message: error.message };
  }
}
