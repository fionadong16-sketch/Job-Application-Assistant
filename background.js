// background/background.js - Main service worker

import { saveJob, getJobs, updateJob, deleteJob } from './storage.js';
import { createReminder, handleAlarm } from './alarms.js';
import { summarizeJD, generateConnectionMessage, generateInterviewQuestions } from '../api/gemini.js';

// Listen for messages from content scripts and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle async responses
  handleMessage(message, sender).then(sendResponse);
  return true; // Keep channel open for async response
});

async function handleMessage(message, sender) {
  const { action, data } = message;
  
  switch (action) {
    case 'saveJob':
      return await handleSaveJob(data);
    
    case 'getJobs':
      return await getJobs(data?.filter);
    
    case 'updateJob':
      return await updateJob(data.id, data.updates);
    
    case 'deleteJob':
      return await deleteJob(data.id);
    
    case 'setReminder':
      return await createReminder(data.jobId, data.reminderDate, data.message);
    
    case 'summarizeJD':
      return await summarizeJD(data.description);
    
    case 'generateMessage':
      return await generateConnectionMessage(data.jobTitle, data.company, data.recipientRole);
    
    case 'generateInterviewQuestions':
      return await generateInterviewQuestions(data.jobTitle, data.company, data.description);
    
    case 'testEmail':
      const { testEmailConfig } = await import('./alarms.js');
      return await testEmailConfig();
    
    default:
      console.warn('Unknown action:', action);
      return { success: false, error: 'Unknown action' };
  }
}

async function handleSaveJob(jobData) {
  try {
    // Summarize JD if provided
    let summary = null;
    if (jobData.description && jobData.description.length > 100) {
      summary = await summarizeJD(jobData.description);
    }
    
    // Save to storage
    const job = {
      ...jobData,
      summary: summary,
      status: 'saved',
      savedAt: new Date().toISOString(),
      contacts: [],
      notes: ''
    };
    
    const result = await saveJob(job);
    
    return { success: true, job: result };
  } catch (error) {
    console.error('Error saving job:', error);
    return { success: false, error: error.message };
  }
}

// Handle alarms (reminders)
chrome.alarms.onAlarm.addListener(handleAlarm);

// On install, initialize storage
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.local.set({
      jobs: [],
      settings: {
        defaultReminderDays: 3,
        geminiApiKey: '' // User needs to add this
      }
    });
    console.log('Job Tracker installed successfully!');
  }
});
