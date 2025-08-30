
export const ZOOM_CONFIG = {
  
  SDK_KEY: process.env.VITE_ZOOM_SDK_KEY || 'YOUR_ZOOM_SDK_KEY',
  SDK_SECRET: process.env.VITE_ZOOM_SDK_SECRET || 'YOUR_ZOOM_SDK_SECRET',
  
  
  meetingConfig: {
    leaveUrl: window.location.origin + '/dashboard',
    success: (success) => {
    },
    error: (error) => {
    }
  }
}


export const generateZoomSignature = async (meetingNumber, role) => {
  try {
    const response = await fetch('http://127.0.0.1:8000/api/zoom/generate-signature/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        meeting_number: meetingNumber,
        role: role 
      })
    })
    
    const data = await response.json()
    return data.signature
  } catch (error) {
    throw error
  }
}
