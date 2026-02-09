// popup/popup.js - Main popup functionality

// State
let jobs = [];
let currentFilter = 'all';
let selectedJob = null;

// DOM Elements
const elements = {
  jobList: document.getElementById('job-list'),
  emptyState: document.getElementById('empty-state'),
  totalJobs: document.getElementById('total-jobs'),
  appliedJobs: document.getElementById('applied-jobs'),
  interviewJobs: document.getElementById('interview-jobs'),
  settingsBtn: document.getElementById('settings-btn'),
  settingsPanel: document.getElementById('settings-panel'),
  saveSettings: document.getElementById('save-settings'),
  closeSettings: document.getElementById('close-settings'),
  testEmail: document.getElementById('test-email'),
  modal: document.getElementById('job-modal'),
  modalBody: document.getElementById('modal-body'),
  modalClose: document.getElementById('modal-close'),
  tabs: document.querySelectorAll('.tab'),
  // Save current page elements
  saveCurrentBtn: document.getElementById('save-current-btn'),
  saveModal: document.getElementById('save-modal'),
  saveModalClose: document.getElementById('save-modal-close'),
  saveModalCancel: document.getElementById('save-modal-cancel'),
  manualSaveBtn: document.getElementById('manual-save-btn')
};

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadJobs();
  await loadSettings();
  setupEventListeners();
  renderJobs();
});

// Load jobs from storage
async function loadJobs() {
  const response = await chrome.runtime.sendMessage({ action: 'getJobs' });
  jobs = response || [];
  updateStats();
}

// Load settings into form
async function loadSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  
  document.getElementById('user-email').value = settings.userEmail || '';
  document.getElementById('emailjs-service').value = settings.emailjsServiceId || '';
  document.getElementById('emailjs-template').value = settings.emailjsTemplateId || '';
  document.getElementById('emailjs-key').value = settings.emailjsPublicKey || '';
  document.getElementById('reminder-days').value = settings.defaultReminderDays || '3';
}

// Setup event listeners
function setupEventListeners() {
  // Settings
  elements.settingsBtn.addEventListener('click', () => {
    elements.settingsPanel.classList.add('active');
  });
  
  elements.closeSettings.addEventListener('click', () => {
    elements.settingsPanel.classList.remove('active');
  });
  
  elements.saveSettings.addEventListener('click', saveSettings);
  elements.testEmail.addEventListener('click', testEmailConfig);
  
  // Job detail modal
  elements.modalClose.addEventListener('click', closeModal);
  elements.modal.addEventListener('click', (e) => {
    if (e.target === elements.modal) closeModal();
  });
  
  // Save current page
  elements.saveCurrentBtn.addEventListener('click', openSaveModal);
  elements.saveModalClose.addEventListener('click', closeSaveModal);
  elements.saveModalCancel.addEventListener('click', closeSaveModal);
  elements.saveModal.addEventListener('click', (e) => {
    if (e.target === elements.saveModal) closeSaveModal();
  });
  elements.manualSaveBtn.addEventListener('click', saveManualJob);
  
  // Tabs
  elements.tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      elements.tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.filter;
      renderJobs();
    });
  });
}

// Save settings
async function saveSettings() {
  const settings = {
    userEmail: document.getElementById('user-email').value,
    emailjsServiceId: document.getElementById('emailjs-service').value,
    emailjsTemplateId: document.getElementById('emailjs-template').value,
    emailjsPublicKey: document.getElementById('emailjs-key').value,
    defaultReminderDays: parseInt(document.getElementById('reminder-days').value)
  };
  
  await chrome.storage.local.set({ settings });
  elements.settingsPanel.classList.remove('active');
  showToast('Settings saved!', 'success');
}

// Test email configuration
async function testEmailConfig() {
  elements.testEmail.textContent = 'Sending...';
  elements.testEmail.disabled = true;
  
  try {
    // Save current settings first
    await saveSettings();
    
    const response = await chrome.runtime.sendMessage({ action: 'testEmail' });
    
    if (response.success) {
      showToast('Test email sent! Check your inbox.', 'success');
    } else {
      showToast(response.message || 'Failed to send test email', 'error');
    }
  } catch (error) {
    showToast('Error: ' + error.message, 'error');
  } finally {
    elements.testEmail.textContent = 'Test Email';
    elements.testEmail.disabled = false;
  }
}

// Update stats
function updateStats() {
  elements.totalJobs.textContent = jobs.length;
  elements.appliedJobs.textContent = jobs.filter(j => 
    ['applied', 'offered'].includes(j.status)
  ).length;
  elements.interviewJobs.textContent = jobs.filter(j => j.status === 'interviewing').length;
}

// Render jobs list
function renderJobs() {
  let filtered = jobs;
  
  if (currentFilter !== 'all') {
    filtered = jobs.filter(j => j.status === currentFilter);
  }
  
  if (filtered.length === 0) {
    elements.emptyState.style.display = 'block';
    elements.jobList.innerHTML = '';
    elements.jobList.appendChild(elements.emptyState);
    return;
  }
  
  elements.emptyState.style.display = 'none';
  elements.jobList.innerHTML = filtered.map(job => createJobCard(job)).join('');
  
  // Add click handlers
  document.querySelectorAll('.job-card').forEach(card => {
    card.addEventListener('click', () => {
      const job = jobs.find(j => j.id === card.dataset.id);
      if (job) openJobModal(job);
    });
  });
}

// Create job card HTML
function createJobCard(job) {
  const date = new Date(job.savedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const contactCount = job.contacts?.length || 0;
  
  return `
    <div class="job-card" data-id="${job.id}">
      <div class="job-card-header">
        <div>
          <div class="job-title">${escapeHtml(job.title || 'Unknown Position')}</div>
          <div class="job-company">${escapeHtml(job.company || 'Unknown Company')}</div>
        </div>
      </div>
      <div class="job-meta">
        <span class="job-status status-${job.status}">${capitalize(job.status)}</span>
        <span>${date}</span>
        ${contactCount > 0 ? `<span>👥 ${contactCount}</span>` : ''}
      </div>
      ${contactCount > 0 ? `
        <div class="job-contacts">
          <div class="job-contacts-label">Contacts:</div>
          ${job.contacts.slice(0, 3).map(c => `<span class="contact-chip">${escapeHtml(c.name)}</span>`).join('')}
          ${contactCount > 3 ? `<span class="contact-chip">+${contactCount - 3} more</span>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// Open job modal
function openJobModal(job) {
  selectedJob = job;
  
  const contactsHtml = job.contacts?.length > 0 
    ? job.contacts.map(c => `
        <div class="contact-item" data-contact-id="${c.id}">
          <div class="contact-info">
            <div class="contact-name">${escapeHtml(c.name)}</div>
            <div class="contact-role">${escapeHtml(c.role || 'Team Member')}</div>
            ${c.connectionSentAt ? `
              <div class="contact-sent-date">Sent: ${new Date(c.connectionSentAt).toLocaleDateString()}</div>
            ` : ''}
          </div>
          <div class="contact-actions">
            ${c.status === 'pending' ? `
              <button class="btn-small btn-send" data-contact-id="${c.id}">📤 Mark Sent</button>
            ` : `
              <select class="status-select-small" data-contact-id="${c.id}">
                <option value="sent" ${c.status === 'sent' ? 'selected' : ''}>Sent</option>
                <option value="connected" ${c.status === 'connected' ? 'selected' : ''}>Connected</option>
                <option value="replied" ${c.status === 'replied' ? 'selected' : ''}>Replied</option>
                <option value="no_response" ${c.status === 'no_response' ? 'selected' : ''}>No Response</option>
              </select>
            `}
          </div>
          ${c.followUpDate && c.status === 'sent' ? `
            <div class="follow-up-badge">Follow up: ${new Date(c.followUpDate).toLocaleDateString()}</div>
          ` : ''}
        </div>
      `).join('')
    : '<p class="hint">No contacts added yet</p>';
  
  elements.modalBody.innerHTML = `
    <h2 class="modal-job-title">${escapeHtml(job.title || 'Unknown Position')}</h2>
    <p class="modal-job-company">${escapeHtml(job.company || 'Unknown Company')}</p>
    
    <div class="modal-section">
      <div class="modal-section-title">Status</div>
      <select class="status-select" id="status-select">
        <option value="saved" ${job.status === 'saved' ? 'selected' : ''}>Saved</option>
        <option value="applied" ${job.status === 'applied' ? 'selected' : ''}>Applied</option>
        <option value="interviewing" ${job.status === 'interviewing' ? 'selected' : ''}>Interviewing</option>
        <option value="offered" ${job.status === 'offered' ? 'selected' : ''}>Offered</option>
        <option value="rejected" ${job.status === 'rejected' ? 'selected' : ''}>Rejected</option>
      </select>
    </div>
    
    ${job.summary ? `
      <div class="modal-section">
        <div class="modal-section-title">🤖 AI Summary</div>
        <p class="modal-summary">${escapeHtml(job.summary)}</p>
      </div>
    ` : ''}
    
    <div class="modal-section">
      <div class="modal-section-title">🎯 Interview Prep</div>
      <div id="interview-questions-container">
        <button id="generate-questions-btn" class="btn btn-secondary" style="width: 100%;">
          Generate Interview Questions
        </button>
      </div>
    </div>
    
    <div class="modal-section">
      <div class="modal-section-title">👥 Connection Tracking</div>
      <p class="hint" style="margin-bottom: 10px;">Log people you reach out to on LinkedIn. Mark as "Sent" when you send a connection request.</p>
      ${contactsHtml}
      <div class="add-contact-form">
        <input type="text" id="contact-name" placeholder="Name">
        <input type="text" id="contact-role" placeholder="Role (optional)">
        <input type="text" id="contact-linkedin" placeholder="LinkedIn URL (optional)">
        <button id="add-contact-btn">+ Add</button>
      </div>
      <button id="generate-message-btn" class="btn btn-secondary" style="width: 100%; margin-top: 10px;">
        ✨ Generate Connection Message
      </button>
      <div id="generated-message-container" style="margin-top: 10px;"></div>
    </div>
    
    <div class="modal-section">
      <div class="modal-section-title">📧 Email Reminder for All Contacts</div>
      <div class="reminder-form">
        <select id="reminder-days-select">
          <option value="1">1 day</option>
          <option value="3">3 days</option>
          <option value="5">5 days</option>
          <option value="7">1 week</option>
        </select>
        <button id="set-reminder-btn">Set Reminder</button>
      </div>
      <p class="hint" style="margin-top: 8px;">Sends email with all contact names to follow up with</p>
    </div>
    
    <div class="modal-section" style="margin-top: 20px;">
      <a href="${escapeHtml(job.url)}" target="_blank" class="btn btn-secondary" style="display: inline-block; text-decoration: none;">
        Open Job Posting →
      </a>
      <button id="delete-job-btn" class="btn" style="background: #fee2e2; color: #dc2626; margin-left: 8px;">
        Delete
      </button>
    </div>
  `;
  
  // Add event listeners
  document.getElementById('status-select').addEventListener('change', async (e) => {
    await updateJobStatus(job.id, e.target.value);
  });
  
  document.getElementById('add-contact-btn').addEventListener('click', async () => {
    const name = document.getElementById('contact-name').value.trim();
    const role = document.getElementById('contact-role').value.trim();
    const linkedinUrl = document.getElementById('contact-linkedin').value.trim();
    if (name) {
      await addContact(job.id, { name, role, linkedinUrl });
    }
  });
  
  // Generate connection message button
  document.getElementById('generate-message-btn')?.addEventListener('click', async () => {
    await generateConnectionMsg(job);
  });
  
  // Mark connection as sent buttons
  document.querySelectorAll('.btn-send').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const contactId = btn.dataset.contactId;
      await markConnectionSent(job.id, contactId);
    });
  });
  
  // Contact status dropdowns
  document.querySelectorAll('.status-select-small').forEach(select => {
    select.addEventListener('change', async (e) => {
      e.stopPropagation();
      const contactId = select.dataset.contactId;
      await updateContactStatus(job.id, contactId, e.target.value);
    });
  });
  
  document.getElementById('set-reminder-btn').addEventListener('click', async () => {
    const days = parseInt(document.getElementById('reminder-days-select').value);
    await setReminder(job.id, days);
  });
  
  document.getElementById('delete-job-btn').addEventListener('click', async () => {
    if (confirm('Delete this job?')) {
      await deleteJob(job.id);
    }
  });
  
  // Interview questions button
  document.getElementById('generate-questions-btn')?.addEventListener('click', async () => {
    await generateInterviewQuestions(job);
  });
  
  elements.modal.classList.add('active');
}

// Generate connection message using Gemini
async function generateConnectionMsg(job) {
  const container = document.getElementById('generated-message-container');
  const btn = document.getElementById('generate-message-btn');
  
  btn.disabled = true;
  btn.textContent = 'Generating...';
  
  try {
    const role = document.getElementById('contact-role')?.value || 'team member';
    const message = await chrome.runtime.sendMessage({
      action: 'generateMessage',
      data: {
        jobTitle: job.title,
        company: job.company,
        recipientRole: role
      }
    });
    
    if (message) {
      container.innerHTML = `
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px;">
          <p style="font-size: 13px; margin: 0 0 8px 0; color: #166534; font-weight: 500;">📋 Copy this message:</p>
          <p style="font-size: 13px; margin: 0; line-height: 1.5;">"${escapeHtml(message)}"</p>
          <button onclick="navigator.clipboard.writeText('${escapeHtml(message).replace(/'/g, "\\'")}'); this.textContent='Copied!'" 
                  class="btn btn-secondary" style="margin-top: 10px; font-size: 12px; padding: 6px 12px;">
            Copy to Clipboard
          </button>
        </div>
      `;
    }
  } catch (error) {
    container.innerHTML = `<p class="hint" style="color: #dc2626;">Error generating message</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Generate Connection Message';
  }
}

// Generate interview questions using Gemini
async function generateInterviewQuestions(job) {
  const container = document.getElementById('interview-questions-container');
  const btn = document.getElementById('generate-questions-btn');
  
  btn.disabled = true;
  btn.textContent = 'Generating...';
  
  try {
    const questions = await chrome.runtime.sendMessage({
      action: 'generateInterviewQuestions',
      data: {
        jobTitle: job.title,
        company: job.company,
        description: job.description
      }
    });
    
    if (questions) {
      container.innerHTML = `
        <div class="interview-questions">
          <pre style="white-space: pre-wrap; font-family: inherit; font-size: 13px; line-height: 1.6; margin: 0;">${escapeHtml(questions)}</pre>
        </div>
        <button id="regenerate-questions-btn" class="btn btn-secondary" style="margin-top: 12px; width: 100%;">
          🔄 Regenerate Questions
        </button>
      `;
      
      document.getElementById('regenerate-questions-btn').addEventListener('click', () => {
        generateInterviewQuestions(job);
      });
    } else {
      container.innerHTML = `
        <p class="hint">Could not generate questions. Make sure Gemini API key is configured.</p>
        <button id="retry-questions-btn" class="btn btn-secondary" style="margin-top: 8px;">Retry</button>
      `;
      document.getElementById('retry-questions-btn').addEventListener('click', () => {
        generateInterviewQuestions(job);
      });
    }
  } catch (error) {
    console.error('Error generating questions:', error);
    container.innerHTML = `
      <p class="hint" style="color: #dc2626;">Error: ${escapeHtml(error.message)}</p>
      <button id="retry-questions-btn" class="btn btn-secondary" style="margin-top: 8px;">Retry</button>
    `;
    document.getElementById('retry-questions-btn')?.addEventListener('click', () => {
      generateInterviewQuestions(job);
    });
  }
}

// Close modal
function closeModal() {
  elements.modal.classList.remove('active');
  selectedJob = null;
}

// Open save modal and try to extract data from current tab
async function openSaveModal() {
  // Reset form
  document.getElementById('manual-title').value = '';
  document.getElementById('manual-company').value = '';
  document.getElementById('manual-location').value = '';
  document.getElementById('manual-url').value = '';
  document.getElementById('manual-description').value = '';
  
  // Try to get current tab info
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab) {
      // Set URL
      document.getElementById('manual-url').value = tab.url || '';
      
      // Try to extract data from page
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: extractPageData
        });
        
        if (results && results[0] && results[0].result) {
          const data = results[0].result;
          if (data.title) document.getElementById('manual-title').value = data.title;
          if (data.company) document.getElementById('manual-company').value = data.company;
          if (data.location) document.getElementById('manual-location').value = data.location;
          if (data.description) document.getElementById('manual-description').value = data.description.slice(0, 2000);
        }
      } catch (e) {
        // Can't inject script (restricted page like chrome://), just use URL
        console.log('Could not extract page data:', e);
      }
    }
  } catch (e) {
    console.error('Error getting tab:', e);
  }
  
  elements.saveModal.classList.add('active');
}

// Function injected into page to extract job data
function extractPageData() {
  // Common selectors for job sites
  const selectors = {
    title: [
      '.job-details-jobs-unified-top-card__job-title',
      '.jobs-unified-top-card__job-title',
      '.posting-headline h2',
      '.app-title',
      'h1.job-title',
      '[data-automation-id="jobPostingHeader"] h2',
      '.jobsearch-JobInfoHeader-title',
      'h1',
      'title'
    ],
    company: [
      '.job-details-jobs-unified-top-card__company-name',
      '.jobs-unified-top-card__company-name',
      '.posting-headline .company',
      '.company-name',
      '[data-automation-id="jobPostingCompanyName"]',
      '[data-company-name="true"]'
    ],
    location: [
      '.job-details-jobs-unified-top-card__bullet',
      '.jobs-unified-top-card__bullet',
      '.posting-categories .location',
      '.location',
      '[data-automation-id="locations"]',
      '[data-testid="job-location"]'
    ],
    description: [
      '.jobs-description__content',
      '.jobs-box__html-content',
      '.posting-description',
      '#content',
      '.job-description',
      '[data-automation-id="jobPostingDescription"]',
      '#jobDescriptionText'
    ]
  };
  
  function findFirst(selectorList) {
    for (const sel of selectorList) {
      const el = document.querySelector(sel);
      if (el && el.innerText?.trim()) {
        return el.innerText.trim();
      }
    }
    return '';
  }
  
  return {
    title: findFirst(selectors.title) || document.title?.split(' - ')[0] || '',
    company: findFirst(selectors.company) || '',
    location: findFirst(selectors.location) || '',
    description: findFirst(selectors.description) || ''
  };
}

// Close save modal
function closeSaveModal() {
  elements.saveModal.classList.remove('active');
}

// Save manually entered job
async function saveManualJob() {
  const title = document.getElementById('manual-title').value.trim();
  const company = document.getElementById('manual-company').value.trim();
  const location = document.getElementById('manual-location').value.trim();
  const url = document.getElementById('manual-url').value.trim();
  const description = document.getElementById('manual-description').value.trim();
  
  if (!title || !company) {
    showToast('Please enter at least job title and company', 'error');
    return;
  }
  
  elements.manualSaveBtn.disabled = true;
  elements.manualSaveBtn.textContent = 'Saving...';
  
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'saveJob',
      data: {
        title,
        company,
        location,
        url,
        description,
        source: url ? new URL(url).hostname : 'manual'
      }
    });
    
    if (response.success) {
      closeSaveModal();
      await loadJobs();
      renderJobs();
      showToast('Job saved!', 'success');
    } else {
      showToast(response.error || 'Failed to save job', 'error');
    }
  } catch (error) {
    showToast('Error saving job: ' + error.message, 'error');
  } finally {
    elements.manualSaveBtn.disabled = false;
    elements.manualSaveBtn.textContent = 'Save Job';
  }
}

// Update job status
async function updateJobStatus(jobId, status) {
  await chrome.runtime.sendMessage({
    action: 'updateJob',
    data: { id: jobId, updates: { status } }
  });
  
  await loadJobs();
  renderJobs();
  showToast('Status updated!', 'success');
}

// Add contact to job
async function addContact(jobId, contact) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;
  
  const contacts = [...(job.contacts || []), {
    id: `contact_${Date.now()}`,
    name: contact.name,
    role: contact.role || '',
    linkedinUrl: contact.linkedinUrl || '',
    status: 'pending',
    connectionSentAt: null,
    followUpDays: 3,
    followUpDate: null,
    addedAt: new Date().toISOString()
  }];
  
  await chrome.runtime.sendMessage({
    action: 'updateJob',
    data: { id: jobId, updates: { contacts } }
  });
  
  await loadJobs();
  openJobModal(jobs.find(j => j.id === jobId));
  showToast('Contact added!', 'success');
}

// Mark connection as sent - starts the follow-up timer
async function markConnectionSent(jobId, contactId) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;
  
  const { settings = {} } = await chrome.storage.local.get('settings');
  const followUpDays = settings.defaultReminderDays || 3;
  
  const now = new Date();
  const followUpDate = new Date(now);
  followUpDate.setDate(followUpDate.getDate() + followUpDays);
  followUpDate.setHours(9, 0, 0, 0);
  
  const contacts = job.contacts.map(c => {
    if (c.id === contactId) {
      return {
        ...c,
        status: 'sent',
        connectionSentAt: now.toISOString(),
        followUpDate: followUpDate.toISOString()
      };
    }
    return c;
  });
  
  await chrome.runtime.sendMessage({
    action: 'updateJob',
    data: { id: jobId, updates: { contacts } }
  });
  
  await loadJobs();
  openJobModal(jobs.find(j => j.id === jobId));
  showToast(`Marked as sent! Follow-up reminder set for ${followUpDate.toLocaleDateString()}`, 'success');
}

// Update contact status
async function updateContactStatus(jobId, contactId, newStatus) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;
  
  const contacts = job.contacts.map(c => {
    if (c.id === contactId) {
      return { ...c, status: newStatus };
    }
    return c;
  });
  
  await chrome.runtime.sendMessage({
    action: 'updateJob',
    data: { id: jobId, updates: { contacts } }
  });
  
  await loadJobs();
  showToast('Status updated!', 'success');
}

// Set reminder with contacts
async function setReminder(jobId, days) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;
  
  const reminderDate = new Date();
  reminderDate.setDate(reminderDate.getDate() + days);
  reminderDate.setHours(9, 0, 0, 0);
  
  try {
    await chrome.runtime.sendMessage({
      action: 'setReminder',
      data: {
        jobId,
        reminderDate: reminderDate.toISOString(),
        message: `Follow up on ${job.title} at ${job.company}`,
        contacts: job.contacts || []
      }
    });
    
    showToast(`Email reminder set for ${reminderDate.toLocaleDateString()}!`, 'success');
  } catch (error) {
    showToast('Error setting reminder: ' + error.message, 'error');
  }
}

// Delete job
async function deleteJob(jobId) {
  await chrome.runtime.sendMessage({
    action: 'deleteJob',
    data: { id: jobId }
  });
  
  closeModal();
  await loadJobs();
  renderJobs();
  showToast('Job deleted', 'success');
}

// Show toast notification
function showToast(message, type = '') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => toast.remove(), 3000);
}

// Utility functions
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
