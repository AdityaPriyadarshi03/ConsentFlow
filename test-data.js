// Test script to add sample permission data to the server
async function addTestData() {
  try {
    // Add sample website with permissions
    const response = await fetch('http://localhost:5050/api/websites/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        websites: [{
          domain: 'meet.google.com',
          url: 'https://meet.google.com',
          favicon: 'https://www.google.com/s2/favicons?domain=meet.google.com&sz=64',
          permissions: [
            {
              permissionId: 'camera',
              permissionName: 'Camera Access',
              isActive: true,
              riskLevel: 'medium',
              sessionStartMs: Date.now() - 30000,
              totalDuration: 30000
            },
            {
              permissionId: 'microphone',
              permissionName: 'Microphone Access', 
              isActive: true,
              riskLevel: 'medium',
              sessionStartMs: Date.now() - 45000,
              totalDuration: 45000
            },
            {
              permissionId: 'location',
              permissionName: 'Location Access',
              isActive: false,
              riskLevel: 'high',
              sessionStartMs: null,
              totalDuration: 5000
            }
          ],
          totalDuration: 75000,
          firstAccess: new Date(Date.now() - 86400000).toISOString(),
          lastAccess: new Date().toISOString(),
          accessCount: 15,
          trustLevel: 'neutral'
        }]
      })
    });
    
    const result = await response.json();
    console.log('Test data added:', result);
    
    // Add another website with different permissions
    const response2 = await fetch('http://localhost:5050/api/websites/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        websites: [{
          domain: 'maps.google.com',
          url: 'https://maps.google.com',
          favicon: 'https://www.google.com/s2/favicons?domain=maps.google.com&sz=64',
          permissions: [
            {
              permissionId: 'location',
              permissionName: 'Location Access',
              isActive: true,
              riskLevel: 'high',
              sessionStartMs: Date.now() - 120000,
              totalDuration: 120000
            }
          ],
          totalDuration: 120000,
          firstAccess: new Date(Date.now() - 3600000).toISOString(),
          lastAccess: new Date().toISOString(),
          accessCount: 5,
          trustLevel: 'suspicious'
        }]
      })
    });
    
    const result2 = await response2.json();
    console.log('Second test data added:', result2);
    
  } catch (error) {
    console.error('Failed to add test data:', error);
  }
}

// Run the test
addTestData();
