import { useState } from 'react'
import { signInWithGoogle } from '../config/firebase'

function SignIn({ onGetVerificationCode, onAuthSuccess }) {
  const [mobileNumber, setMobileNumber] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleMobileNumberChange = (e) => {
    const value = e.target.value.replace(/\D/g, '')
    if (value.length <= 10) {
      setMobileNumber(value)
    }
    setError('')
  }

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true)
      setError('')
      
      const result = await signInWithGoogle()
      
      if (result.success) {
        
        localStorage.setItem('user', JSON.stringify({
          uid: result.user.uid,
          name: result.user.displayName,
          email: result.user.email,
          phone: result.user.phoneNumber,
          photo: result.user.photoURL,
          token: result.token
        }))
        
        onAuthSuccess && onAuthSuccess(result.user)
      } else {
        setError(result.error || 'Google Sign-In failed')
      }
    } catch (error) {
      setError('Failed to sign in with Google')
    } finally {
      setLoading(false)
    }
  }

  const handlePhoneAuth = async () => {
    if (mobileNumber.length !== 10) {
      setError('Please enter a valid 10-digit mobile number')
      return
    }

    try {
      setLoading(true)
      setError('')
      
  const phoneNumber = `+91${mobileNumber}`
      const res = await fetch('http://127.0.0.1:8000/api/auth/request-otp/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: mobileNumber })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || 'Failed to send OTP')
      }
      
      localStorage.setItem('otpMeta', JSON.stringify({ phone: mobileNumber, reference: data.reference, ts: Date.now() }))
      onGetVerificationCode({ verificationId: data.reference, phone: phoneNumber }, phoneNumber)
      
    } catch (error) {
  setError('Failed to send OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerificationClick = () => {
    handlePhoneAuth()
  }

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-start max-w-[400px] mx-auto border border-gray-200 rounded-xl shadow-sm">
      <div className="w-full flex flex-col items-center">
        <div className="w-[376px] h-[232px] flex items-start justify-center overflow-hidden">
          <img 
            src="/leaf.png" 
            alt="Decorative leaves" 
            className="w-[376px] h-[232px] object-cover object-top"
            style={{marginTop: '-20px'}}
          />
        </div>
        <div className="w-full flex flex-col items-center px-6 pt-2 pb-8">
          <div className="w-full max-w-[351px] flex flex-col items-center">
            <h1 className="text-3xl font-bold text-gray-900 mt-8 mb-2">Sign In</h1>
            <p className="text-base text-gray-600 mb-8">Begin Your Path of Peace and Puja</p>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 w-full">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}
            <div className="w-full space-y-4">
              <div>
                <label className="block text-base font-medium text-gray-700 mb-2">Mobile number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-gray-500 text-base">+91</span>
                  </div>
                  <input
                    type="tel"
                    value={mobileNumber}
                    onChange={handleMobileNumberChange}
                    className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-base bg-white"
                    placeholder="Enter your mobile number"
                    maxLength="10"
                    disabled={loading}
                  />
                </div>
              </div>
              <button
                onClick={handleVerificationClick}
                disabled={loading || mobileNumber.length !== 10}
                className="w-full py-3 px-4 rounded-lg font-semibold text-base focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:cursor-not-allowed transition-colors"
                style={{
                  backgroundColor: loading || mobileNumber.length !== 10 ? '#CCCCCC' : '#638973',
                  color: loading || mobileNumber.length !== 10 ? '#fff' : '#fff',
                  border: 'none',
                  height: '56px',
                  marginBottom: '16px'
                }}
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Sending OTP...
                  </div>
                ) : (
                  'Get Verification code'
                )}
              </button>
              <div className="flex items-center w-full my-2">
                <div className="flex-grow h-px bg-gray-200"></div>
                <span className="mx-3 text-gray-400 text-sm">Or</span>
                <div className="flex-grow h-px bg-gray-200"></div>
              </div>
              <button
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white border border-gray-200 text-gray-700 py-3 px-4 rounded-lg font-semibold text-base hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                style={{height: '56px'}}
              >
                {loading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-600 mr-2"></div>
                    Signing in...
                  </div>
                ) : (
                  <>
                    <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        
        {}
        <div id="recaptcha-container" className="hidden"></div>
      </div>
    </div>
  )
}

export default SignIn
