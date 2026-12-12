// Clear test data from server
async function clearTestData() {
  try {
    // Clear all website data
    const response = await fetch('http://localhost:5050/api/websites', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const result = await response.json();
    console.log('Test data cleared:', result);
    
    // Clear all events
    const eventsResponse = await fetch('http://localhost:5050/api/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const eventsResult = await eventsResponse.json();
    console.log('Events cleared:', eventsResult);
    
  } catch (error) {
    console.error('Failed to clear data:', error);
  }
}

clearTestData();
