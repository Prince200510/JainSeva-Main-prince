
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, RecaptchaVerifier, signInWithPhoneNumber, signInWithPopup } from 'firebase/auth'
import { getStorage } from 'firebase/storage'


const firebaseConfig = {
  apiKey: "AIzaSyAnZ7ikkmUwkV8nSRj1ETDi1pQ53rMgMoI",
  authDomain: "temple-a1be6.firebaseapp.com",
  databaseURL: "https://temple-a1be6-default-rtdb.firebaseio.com",
  projectId: "temple-a1be6",
  storageBucket: "temple-a1be6.firebasestorage.app",
  messagingSenderId: "653685573670",
  appId: "1:653685573670:web:e694720131ee874ca9bee7",
  measurementId: "G-8M1VNYX5R3"
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const storage = getStorage(app)

export const googleProvider = new GoogleAuthProvider()

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider)
    return {
      success: true,
      user: result.user,
      token: await result.user.getIdToken()
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    }
  }
}

export const setupRecaptcha = (elementId) => {
  try {
    window.recaptchaVerifier = new RecaptchaVerifier(auth, elementId, {
      'size': 'invisible',
      'callback': (response) => {
      },
      'expired-callback': () => {
      }
    })
    return window.recaptchaVerifier
  } catch (error) {
    throw error
  }
}

export const sendOTPToPhone = async (phoneNumber) => {
  try {
    if (!window.recaptchaVerifier) {
      setupRecaptcha('recaptcha-container')
    }
    
    const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, window.recaptchaVerifier)
    return {
      success: true,
      confirmationResult
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    }
  }
}

export const verifyOTP = async (confirmationResult, otpCode) => {
  try {
    const result = await confirmationResult.confirm(otpCode)
    return {
      success: true,
      user: result.user,
      token: await result.user.getIdToken()
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    }
  }
}

export const signOut = async () => {
  try {
    await auth.signOut()
    return { success: true }
  } catch (error) {
    return { success: false, error: error.message }
  }
}

export default app
