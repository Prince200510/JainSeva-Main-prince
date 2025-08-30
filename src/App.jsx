import { useState, useEffect } from 'react'
import SignIn from './components/SignIn'
import OTPVerification from './components/OTPVerification'
import TempleList from './components/TempleList'
import MyBooking from './components/MyBooking'
import Calendar from './components/Calendar'
import Profile from './components/Profile'
import Booking from './components/Booking'
import Payment from './components/Payment'
import PanditDetails from './components/PanditDetails'

function App() {
  const [currentPage, setCurrentPage] = useState('signin')
  const [selectedBookingItem, setSelectedBookingItem] = useState(null)
  const [selectedTemple, setSelectedTemple] = useState(null)
  const [bookingData, setBookingData] = useState(null)
  const [selectedPujaItem, setSelectedPujaItem] = useState(null)
  const [otpConfirmationResult, setOtpConfirmationResult] = useState(null)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  
  useEffect(() => {
    const checkAuthState = () => {
      try {
        const storedUser = localStorage.getItem('user')
        const storedPage = localStorage.getItem('currentPage')
        
        if (storedUser) {
          const userData = JSON.parse(storedUser)
          
          if (userData.phone) {
            
            const validPages = ['templelist', 'mybooking', 'calendar']
            const pageToSet = validPages.includes(storedPage) ? storedPage : 'templelist'
            setCurrentPage(pageToSet)
          } else {
            
            localStorage.removeItem('user')
            localStorage.removeItem('currentPage')
          }
        }
      } catch (error) {
        localStorage.removeItem('user') 
        localStorage.removeItem('currentPage')
      }
      setIsLoading(false)
    }

    checkAuthState()
  }, [])

  
  useEffect(() => {
    if (!isLoading && currentPage !== 'signin' && currentPage !== 'otp') {
      localStorage.setItem('currentPage', currentPage)
    }
  }, [currentPage, isLoading])

  const handleGetVerificationCode = (confirmationResult, phone) => {
    setOtpConfirmationResult(confirmationResult)
    setPhoneNumber(phone)
    setCurrentPage('otp')
  }

  const handleAuthSuccess = (user) => {
    
    setCurrentPage('templelist')
  }

  const handleBackToSignIn = () => {
    setCurrentPage('signin')
    setOtpConfirmationResult(null)
    setPhoneNumber('')
  }

  const handleVerificationSuccess = (user) => {
    setCurrentPage('templelist')
  }

  const handleBackToOTP = () => {
    setCurrentPage('otp')
  }

  const handleNavigateToBooking = () => {
    setCurrentPage('mybooking')
  }

  const handleBackToTempleList = () => {
    setCurrentPage('templelist')
  }

  const handleNavigateToCalendar = () => {
    setCurrentPage('calendar')
  }

  const handleBackFromCalendar = () => {
    setCurrentPage('templelist')
  }

  const handleNavigateToProfile = () => {
    setCurrentPage('profile')
  }

  const handleBackFromProfile = () => {
    setCurrentPage('templelist')
  }

  const handleNavigateToPanditDetails = (temple) => {
    setSelectedTemple(temple)
    setCurrentPage('panditdetails')
  }

  const handleBackFromPanditDetails = () => {
    setSelectedTemple(null)
    setCurrentPage('templelist')
  }

  const handleLogout = () => {
    localStorage.removeItem('user')
    localStorage.removeItem('otpConfirmation')
    localStorage.removeItem('currentPage')
    setCurrentPage('signin')
    setOtpConfirmationResult(null)
    setPhoneNumber('')
  }

  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {currentPage === 'signin' && (
        <SignIn 
          onGetVerificationCode={handleGetVerificationCode}
          onAuthSuccess={handleAuthSuccess}
        />
      )}
      {currentPage === 'otp' && (
        <OTPVerification 
          onBack={handleBackToSignIn} 
          onVerificationSuccess={handleVerificationSuccess}
          confirmationResult={otpConfirmationResult}
          phoneNumber={phoneNumber}
        />
      )}
      {currentPage === 'templelist' && (
        <TempleList 
          onBack={handleBackToOTP} 
          onNavigateToBooking={handleNavigateToBooking}
          onCalendar={handleNavigateToCalendar}
          onProfile={handleNavigateToProfile}
          onLogout={handleLogout}
          onPanditDetails={handleNavigateToPanditDetails}
          onBookingSelect={(item) => {
            setSelectedBookingItem(item)
            setCurrentPage('booking')
          }}
        />
      )}
      {currentPage === 'mybooking' && (
        <MyBooking 
          onBack={handleBackToTempleList} 
          onLogout={handleLogout}
          onCalendar={handleNavigateToCalendar}
          onProfile={handleNavigateToProfile}
        />
      )}
      {currentPage === 'calendar' && (
        <Calendar 
          onBack={handleBackFromCalendar} 
          onNavigateToBooking={handleNavigateToBooking}
          onProfile={handleNavigateToProfile}
        />
      )}
      {currentPage === 'profile' && (
        <Profile 
          onBack={handleBackFromProfile} 
          onLogout={handleLogout}
          onNavigateToBooking={handleNavigateToBooking}
          onCalendar={handleNavigateToCalendar}
        />
      )}
      {currentPage === 'booking' && (
        <Booking 
          onBack={() => setCurrentPage('templelist')}
          selectedItem={selectedBookingItem}
          onContinue={(data) => {
            setBookingData(data)
            
            setSelectedPujaItem(data.selectedItem || data.pujaDetails || null)
            setCurrentPage('payment')
          }}
        />
      )}
      {currentPage === 'payment' && (
        <Payment 
          onBack={() => { setSelectedPujaItem(null); setCurrentPage('booking') }}
          bookingData={bookingData}
          
          selectedItem={selectedPujaItem || selectedBookingItem}
          onPaymentSuccess={() => setCurrentPage('mybooking')}
        />
      )}
      {currentPage === 'panditdetails' && (
        <PanditDetails 
          temple={selectedTemple}
          onBack={handleBackFromPanditDetails}
        />
      )}
    </>
  )
}

export default App
