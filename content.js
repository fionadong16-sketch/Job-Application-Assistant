// content/content.js - Injected into job pages

// Site-specific extractors
const extractors = {
  'linkedin.com': () => {
    const container = document.querySelector('.job-details-jobs-unified-top-card__container--two-pane') ||
                      document.querySelector('.jobs-unified-top-card');
    return {
      title: document.querySelector('.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title')?.innerText?.trim(),
      company: document.querySelector('.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name')?.innerText?.trim(),
      location: document.querySelector('.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet')?.innerText?.trim(),
      description: document.querySelector('.jobs-description__content, .jobs-box__html-content')?.innerText?.trim()
    };
  },
  
  'greenhouse.io': () => ({
    title: document.querySelector('.app-title, h1.job-title')?.innerText?.trim(),
    company: document.querySelector('.company-name')?.innerText?.trim() || 
             document.querySelector('meta[property="og:site_name"]')?.content,
    location: document.querySelector('.location')?.innerText?.trim(),
    description: document.querySelector('#content, .job-description')?.innerText?.trim()
  }),
  
  'lever.co': () => ({
    title: document.querySelector('.posting-headline h2')?.innerText?.trim(),
    company: document.querySelector('.posting-headline .company')?.innerText?.trim() ||
             document.querySelector('.main-header-logo img')?.alt,
    location: document.querySelector('.posting-categories .location')?.innerText?.trim(),
    description: document.querySelector('.posting-description')?.innerText?.trim()
  }),
  
  'myworkdayjobs.com': () => ({
    title: document.querySelector('[data-automation-id="jobPostingHeader"] h2, .css-1q2dra3')?.innerText?.trim(),
    company: document.querySelector('[data-automation-id="jobPostingCompanyName"]')?.innerText?.trim(),
    location: document.querySelector('[data-automation-id="locations"]')?.innerText?.trim(),
    description: document.querySelector('[data-automation-id="jobPostingDescription"]')?.innerText?.trim()
  }),
  
  'indeed.com': () => ({
    title: document.querySelector('.jobsearch-JobInfoHeader-title')?.innerText?.trim(),
    company: document.querySelector('[data-company-name="true"], .jobsearch-CompanyInfoWithoutHeaderImage')?.innerText?.trim(),
    location: document.querySelector('[data-testid="job-location"]')?.innerText?.trim(),
    description: document.querySelector('#jobDescriptionText')?.innerText?.trim()
  })
};

// Get the right extractor for current site
function getExtractor() {
  const hostname = window.location.hostname;
  for (const [site, extractor] of Object.entries(extractors)) {
    if (hostname.includes(site)) {
      return extractor;
    }
  }
  return null;
}

// Extract job data from current page
function extractJobData() {
  const extractor = getExtractor();
  
  if (extractor) {
    const data = extractor();
    return {
      ...data,
      url: window.location.href,
      source: window.location.hostname
    };
  }
  
  // Fallback: generic extraction
  return {
    title: document.title,
    company: null,
    location: null,
    description: document.body.innerText.slice(0, 5000),
    url: window.location.href,
    source: window.location.hostname
  };
}

// Create and inject the save button
function injectSaveButton() {
  // Check if already injected
  if (document.getElementById('job-tracker-save-btn')) return;
  
  const button = document.createElement('button');
  button.id = 'job-tracker-save-btn';
  button.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
      <polyline points="17 21 17 13 7 13 7 21"/>
      <polyline points="7 3 7 8 15 8"/>
    </svg>
    <span>Save Job</span>
  `;
  
  button.addEventListener('click', handleSaveClick);
  document.body.appendChild(button);
}

// Handle save button click
async function handleSaveClick() {
  const button = document.getElementById('job-tracker-save-btn');
  const originalContent = button.innerHTML;
  
  try {
    // Update button state
    button.innerHTML = '<span>Saving...</span>';
    button.classList.add('loading');
    
    // Extract job data
    const jobData = extractJobData();
    
    if (!jobData.title && !jobData.company) {
      throw new Error('Could not extract job details. Please try again or save manually.');
    }
    
    // Send to background script
    const response = await chrome.runtime.sendMessage({
      action: 'saveJob',
      data: jobData
    });
    
    if (response.success) {
      button.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        <span>Saved!</span>
      `;
      button.classList.add('success');
      
      // Reset after delay
      setTimeout(() => {
        button.innerHTML = originalContent;
        button.classList.remove('success', 'loading');
      }, 2000);
    } else {
      throw new Error(response.error || 'Failed to save job');
    }
  } catch (error) {
    console.error('Error saving job:', error);
    button.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="15" y1="9" x2="9" y2="15"/>
        <line x1="9" y1="9" x2="15" y2="15"/>
      </svg>
      <span>Error</span>
    `;
    button.classList.add('error');
    
    setTimeout(() => {
      button.innerHTML = originalContent;
      button.classList.remove('error', 'loading');
    }, 2000);
  }
}

// Initialize
function init() {
  // Wait a bit for dynamic content to load (especially for SPAs like LinkedIn)
  setTimeout(injectSaveButton, 1500);
  
  // Re-inject on URL changes (for SPAs)
  let lastUrl = location.href;
  new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(injectSaveButton, 1500);
    }
  }).observe(document, { subtree: true, childList: true });
}

// Start when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
