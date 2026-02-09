# Job Tracker Chrome Extension

Track job applications, get H1B sponsorship info, and receive email reminders to follow up with contacts.

## Features

- 💼 **Save jobs** from LinkedIn, Greenhouse, Lever, Workday, Indeed with one click
- 🏢 **H1B Sponsorship check** - instantly see if a company has sponsored visas
- 🤖 **AI-powered JD summaries** using Gemini API
- 📧 **Email reminders** with contact names to follow up with
- 👥 **Contact tracking** - log people you've reached out to per job
- 📊 **Dashboard** to track all applications and statuses

## Quick Start

### 1. Load the Extension

1. Open Chrome → `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select this `job-tracker-extension` folder

### 2. Configure Settings

Click the extension icon → Settings (gear icon):

**Required for email reminders:**
1. Go to [EmailJS](https://www.emailjs.com/) and create a free account
2. Create a new Email Service (connect your Gmail/Outlook)
3. Create an Email Template with these variables:
   - `{{to_email}}` - recipient email
   - `{{job_title}}` - job title
   - `{{company_name}}` - company name
   - `{{job_url}}` - link to job posting
   - `{{contacts_list}}` - formatted list of contacts
   - `{{custom_message}}` - reminder message
   - `{{reminder_date}}` - date of reminder

4. Copy your Service ID, Template ID, and Public Key into the extension settings

**Optional - for AI summaries:**
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create an API key
3. Paste it in the extension settings

### 3. Start Tracking!

1. Browse to any job posting (LinkedIn, Greenhouse, etc.)
2. Click the blue "Save Job" button that appears
3. The job will be saved with H1B info and AI summary
4. Open the extension to manage your applications

## EmailJS Template Example

```
Subject: 📋 Follow-up Reminder: {{job_title}} at {{company_name}}

Hi!

This is your reminder to follow up on your application.

Job: {{job_title}}
Company: {{company_name}}
Link: {{job_url}}

People to contact:
{{contacts_list}}

{{custom_message}}

Good luck!
- Job Tracker Extension
```

## File Structure

```
job-tracker-extension/
├── manifest.json          # Extension config
├── background/
│   ├── background.js      # Service worker
│   ├── storage.js         # Chrome storage operations
│   └── alarms.js          # Email reminder system
├── content/
│   ├── content.js         # Injected save button
│   └── content.css        # Styles for injected elements
├── popup/
│   ├── popup.html         # Dashboard UI
│   ├── popup.js           # Dashboard logic
│   └── popup.css          # Dashboard styles
├── api/
│   ├── gemini.js          # Gemini API for AI features
│   └── h1b.js             # H1B data lookup
├── data/
│   └── h1b-sponsors.json  # H1B sponsorship data
├── icons/
│   └── *.png              # Extension icons
└── docs/
    ├── architecture-simple.html    # Non-technical diagram
    └── architecture-technical.html # Technical diagram
```

## Development

### Adding Support for New Job Sites

Edit `content/content.js` and add a new extractor:

```javascript
const extractors = {
  // ... existing extractors
  'newsite.com': () => ({
    title: document.querySelector('.job-title-selector')?.innerText?.trim(),
    company: document.querySelector('.company-selector')?.innerText?.trim(),
    location: document.querySelector('.location-selector')?.innerText?.trim(),
    description: document.querySelector('.description-selector')?.innerText?.trim()
  })
};
```

Also update `manifest.json` to include the new domain in `host_permissions` and `content_scripts.matches`.

### Expanding H1B Data

Edit `data/h1b-sponsors.json` to add more companies:

```json
{
  "companies": {
    "Company Name": { "count": 100, "lastYear": 2024 }
  }
}
```

Data sources:
- https://h1bdata.info
- USCIS H1B Employer Data Hub

## Team Tasks

### Technical (Shafi)
- [ ] Extension scaffold ✅
- [ ] Save job functionality
- [ ] Chrome storage
- [ ] Email reminders via EmailJS
- [ ] Gemini API integration
- [ ] Site-specific extractors

### Non-Technical (Partner)
- [ ] Research top 10 job sites with CSS selectors
- [ ] Compile H1B company data (expand JSON file)
- [ ] Design UI mockups
- [ ] Test on 10+ job postings
- [ ] Write demo script
- [ ] Create submission materials

## License

MIT - Built for Gemini Hackathon 2025
