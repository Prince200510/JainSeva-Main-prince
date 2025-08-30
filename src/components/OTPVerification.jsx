import { useState, useRef, useEffect } from 'react'
import leafImg from '../assets/leaf.png'
import { signInWithGoogle } from '../config/firebase'

export default function OTPVerification({ confirmationResult, phoneNumber, onVerificationSuccess, onError }) {
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const inputRefs = useRef([])
  const [loading, setLoading] = useState(false)
  const [verificationId, setVerificationId] = useState('')
  const [error, setError] = useState('')
  
  useEffect(() => {
    if (inputRefs.current[0]) inputRefs.current[0].focus()
  }, [])

  const handleChange = (idx, val) => {
    if (!/^[0-9]?$/.test(val)) return
    const newOtp = [...otp]
    newOtp[idx] = val
    setOtp(newOtp)
    if (val && idx < 5) inputRefs.current[idx + 1].focus()
  }

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) {
      inputRefs.current[idx - 1].focus()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    setOtp(pasted.split('').concat(Array(6).fill('')).slice(0, 6))
    if (inputRefs.current[5]) inputRefs.current[5].focus()
  }

  const isComplete = otp.every((d) => d)

  
  const handleContinue = async () => {
    if (!isComplete) {
      setError('Please enter the complete OTP')
      return
    }
    setLoading(true)
    setError('')
    try {
      const code = otp.join('')
      const cleanPhone = phoneNumber.replace('+91','')
      const res = await fetch('http://127.0.0.1:8000/api/auth/verify-otp/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: cleanPhone, otp: code })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setError(data.message || 'Invalid OTP')
        return
      }
      const roleRes = await fetch('http://127.0.0.1:8000/api/auth/get-user-role/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      })
      const roleData = await roleRes.json()
      const userData = {
        uid: `user_${cleanPhone}`,
        phone: cleanPhone,
        displayName: roleData.name,
        email: roleData.email,
        role: roleData.role,
        temple: roleData.temple || null,
        permissions: roleData.permissions || []
      }
      localStorage.setItem('user', JSON.stringify(userData))
      const user = { uid: userData.uid, phoneNumber: phoneNumber, displayName: userData.displayName }
      if (onVerificationSuccess) onVerificationSuccess(user)
    } catch (err) {
      setError('Verification failed. Please try again.')
      if (onError) onError(err.message)
    } finally {
      setLoading(false)
    }
  }

  
  const handleGoogle = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await signInWithGoogle()
      if (result.success) {
        if (onVerificationSuccess) onVerificationSuccess(result.user)
      } else {
        setError(result.error || 'Google sign-in failed.')
        if (onError) onError(result.error)
      }
    } catch (err) {
      setError('Google sign-in failed.')
      if (onError) onError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-4 pt-2 pb-10">
      <div className="w-full flex justify-center">
        <img
          src="/leaf.png"
          alt="Decorative leaves"
          className="w-full max-w-[380px] h-[180px] sm:h-[200px] object-cover object-top -mt-4"
        />
      </div>
      <div className="w-full max-w-[380px] bg-white rounded-2xl mt-6 flex flex-col items-center px-2 sm:px-4">
        <h1 className="text-center text-[28px] sm:text-[32px] font-bold leading-tight mb-1">Sign In</h1>
        <p className="text-center text-[15px] sm:text-[16px] leading-[22px] sm:leading-6 mb-6">Enter verification code here</p>
        {error && (
          <div className="w-full text-center text-[13px] sm:text-[14px] mb-4 rounded-lg px-3 py-2 border border-[#ffcdd2] bg-[#fff0f0] text-[#d32f2f]">{error}</div>
        )}
        <div className="flex justify-between gap-2 sm:gap-4 w-full mb-6">
          {otp.map((digit, idx) => (
            <input
              key={idx}
              ref={el => inputRefs.current[idx] = el}
              type="text"
              inputMode="numeric"
              maxLength="1"
              value={digit}
              onChange={e => handleChange(idx, e.target.value)}
              onKeyDown={e => handleKeyDown(idx, e)}
              onPaste={idx === 0 ? handlePaste : undefined}
              className="w-10 h-12 sm:w-12 sm:h-12 rounded-xl border border-gray-300 text-center text-[22px] font-medium tracking-[2px] bg-white outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 transition disabled:opacity-60"
              disabled={loading}
              aria-label={`OTP digit ${idx+1}`}
            />
          ))}
        </div>
        <button
          onClick={handleContinue}
          disabled={!isComplete || loading}
          className={`w-full h-[52px] rounded-xl font-semibold text-[18px] sm:text-[20px] mb-5 transition-colors ${isComplete && !loading ? 'bg-[#638973] text-white' : 'bg-[#CCCCCC] text-[#757575] cursor-not-allowed'}`}
        >
          {loading ? 'Verifying...' : 'Continue'}
        </button>
        <div className="flex items-center w-full mb-6 gap-2">
          <div className="flex-1 border-t border-gray-200" />
            <span className="text-gray-400 text-[15px]">Or</span>
          <div className="flex-1 border-t border-gray-200" />
        </div>
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full h-12 rounded-xl border border-gray-200 bg-white flex items-center justify-center gap-3 font-medium text-[16px] sm:text-[18px] text-[#212121] mb-2 disabled:opacity-60"
        >
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          {loading ? 'Signing in...' : 'Continue with Google'}
        </button>
      </div>
    </div>
  )
}
