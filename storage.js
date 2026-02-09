// background/storage.js - Chrome storage operations

// Generate unique ID
function generateId() {
  return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Save a new job
export async function saveJob(jobData) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const newJob = {
    id: generateId(),
    ...jobData
  };
  
  jobs.unshift(newJob); // Add to beginning
  await chrome.storage.local.set({ jobs });
  
  return newJob;
}

// Get all jobs, optionally filtered
export async function getJobs(filter = null) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  if (!filter) return jobs;
  
  return jobs.filter(job => {
    if (filter.status && job.status !== filter.status) return false;
    if (filter.company && !job.company.toLowerCase().includes(filter.company.toLowerCase())) return false;
    if (filter.h1bOnly && !job.h1bSponsorship?.sponsors) return false;
    return true;
  });
}

// Update a job by ID
export async function updateJob(jobId, updates) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const index = jobs.findIndex(j => j.id === jobId);
  if (index === -1) {
    throw new Error('Job not found');
  }
  
  jobs[index] = { ...jobs[index], ...updates, updatedAt: new Date().toISOString() };
  await chrome.storage.local.set({ jobs });
  
  return jobs[index];
}

// Delete a job by ID
export async function deleteJob(jobId) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const filtered = jobs.filter(j => j.id !== jobId);
  
  if (filtered.length === jobs.length) {
    throw new Error('Job not found');
  }
  
  await chrome.storage.local.set({ jobs: filtered });
  
  // Also clear any alarms for this job
  await chrome.alarms.clear(`reminder_${jobId}`);
  
  return { success: true };
}

// Add a contact to a job with connection tracking
export async function addContact(jobId, contact) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const index = jobs.findIndex(j => j.id === jobId);
  if (index === -1) {
    throw new Error('Job not found');
  }
  
  const newContact = {
    id: `contact_${Date.now()}`,
    name: contact.name,
    role: contact.role || '',
    linkedinUrl: contact.linkedinUrl || '',
    
    // Connection tracking
    status: 'pending', // pending, sent, connected, replied, no_response
    connectionSentAt: null, // Date when you sent the request
    followUpDays: contact.followUpDays || 3, // Days after sending to follow up
    followUpDate: null, // Auto-calculated
    followUpSent: false, // Track if reminder was sent
    
    // Notes
    notes: contact.notes || '',
    
    addedAt: new Date().toISOString()
  };
  
  jobs[index].contacts = jobs[index].contacts || [];
  jobs[index].contacts.push(newContact);
  
  await chrome.storage.local.set({ jobs });
  
  return newContact;
}

// Log that you sent a connection request
export async function logConnectionSent(jobId, contactId, followUpDays = 3) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const jobIndex = jobs.findIndex(j => j.id === jobId);
  if (jobIndex === -1) {
    throw new Error('Job not found');
  }
  
  const contactIndex = jobs[jobIndex].contacts.findIndex(c => c.id === contactId);
  if (contactIndex === -1) {
    throw new Error('Contact not found');
  }
  
  const now = new Date();
  const followUpDate = new Date(now);
  followUpDate.setDate(followUpDate.getDate() + followUpDays);
  followUpDate.setHours(9, 0, 0, 0); // 9 AM
  
  jobs[jobIndex].contacts[contactIndex] = {
    ...jobs[jobIndex].contacts[contactIndex],
    status: 'sent',
    connectionSentAt: now.toISOString(),
    followUpDays: followUpDays,
    followUpDate: followUpDate.toISOString()
  };
  
  await chrome.storage.local.set({ jobs });
  
  return jobs[jobIndex].contacts[contactIndex];
}

// Update contact status
export async function updateContact(jobId, contactId, updates) {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  
  const jobIndex = jobs.findIndex(j => j.id === jobId);
  if (jobIndex === -1) {
    throw new Error('Job not found');
  }
  
  const contactIndex = jobs[jobIndex].contacts.findIndex(c => c.id === contactId);
  if (contactIndex === -1) {
    throw new Error('Contact not found');
  }
  
  jobs[jobIndex].contacts[contactIndex] = {
    ...jobs[jobIndex].contacts[contactIndex],
    ...updates
  };
  
  await chrome.storage.local.set({ jobs });
  
  return jobs[jobIndex].contacts[contactIndex];
}

// Get all contacts needing follow-up (across all jobs)
export async function getContactsNeedingFollowUp() {
  const { jobs = [] } = await chrome.storage.local.get('jobs');
  const now = new Date();
  
  const needFollowUp = [];
  
  for (const job of jobs) {
    for (const contact of (job.contacts || [])) {
      if (
        contact.status === 'sent' && 
        contact.followUpDate && 
        new Date(contact.followUpDate) <= now &&
        !contact.followUpSent
      ) {
        needFollowUp.push({
          ...contact,
          jobId: job.id,
          jobTitle: job.title,
          company: job.company
        });
      }
    }
  }
  
  return needFollowUp;
}

// Get/set settings
export async function getSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  return settings;
}

export async function updateSettings(updates) {
  const { settings = {} } = await chrome.storage.local.get('settings');
  const newSettings = { ...settings, ...updates };
  await chrome.storage.local.set({ settings: newSettings });
  return newSettings;
}
