import { chromium } from 'playwright';
import fs from 'fs';

const URL = 'https://open.epic.com/MyApps/Endpoints';

async function scrapeEpicEndpoints() {
  console.log('Launching browser...');
  const browser = await chromium.launch({
    headless: true
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    console.log(`Navigating to ${URL}...`);
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });

    // Wait for the table to load
    console.log('Waiting for table to load...');
    await page.waitForSelector('#r4-endpoint-table', { timeout: 30000 });

    // Extract endpoint data from the table
    console.log('Extracting endpoint data...');
    const endpoints = await page.evaluate(() => {
      const rows = document.querySelectorAll('#r4-endpoint-table tbody tr');
      const data = [];

      rows.forEach((row) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 3) {
          const organizationId = cells[0]?.textContent?.trim() || '';
          const organizationName = cells[1]?.textContent?.trim() || '';
          const fhirBaseUrl = cells[2]?.textContent?.trim() || '';

          if (organizationId && organizationName) {
            data.push({
              organizationId,
              organizationName,
              productionFhirBaseUrl: fhirBaseUrl
            });
          }
        }
      });

      return data;
    });

    console.log(`Found ${endpoints.length} endpoints`);

    // Save as JSON
    const jsonOutput = JSON.stringify(endpoints, null, 2);
    fs.writeFileSync('epic_endpoints.json', jsonOutput);
    console.log('Saved to epic_endpoints.json');

    // Save as CSV
    const csvHeader = 'Organization ID,Organization Name,Production FHIR Base URL';
    const csvRows = endpoints.map(e => 
      `"${e.organizationId}","${e.organizationName.replace(/"/g, '""')}","${e.productionFhirBaseUrl}"`
    );
    const csvOutput = [csvHeader, ...csvRows].join('\n');
    fs.writeFileSync('epic_endpoints.csv', csvOutput);
    console.log('Saved to epic_endpoints.csv');

    // Print sample data
    console.log('\nSample data (first 5 entries):');
    endpoints.slice(0, 5).forEach((e, i) => {
      console.log(`${i + 1}. ${e.organizationName} (ID: ${e.organizationId})`);
      console.log(`   URL: ${e.productionFhirBaseUrl}`);
    });

    return endpoints;

  } catch (error) {
    console.error('Error scraping:', error.message);
    
    // Take screenshot for debugging
    await page.screenshot({ path: 'error_screenshot.png' });
    console.log('Screenshot saved to error_screenshot.png for debugging');
    
    throw error;
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

// Run the scraper
scrapeEpicEndpoints()
  .then((data) => {
    console.log(`\nSuccessfully scraped ${data.length} Epic endpoints!`);
  })
  .catch((error) => {
    console.error('Scraping failed:', error);
    process.exit(1);
  });
