import { useEffect } from 'react'
import pujaSuccess from '../assets/Vector.png'

export default function PaymentSuccess({ onClose, delay = 2200 }) {
  useEffect(() => {
    const t = setTimeout(() => { onClose && onClose() }, delay)
    return () => clearTimeout(t)
  }, [onClose, delay])

  return (
    <div className="fixed inset-0 bg-white/95 z-50 flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center">
        <img src={pujaSuccess} alt="Success" className="mx-auto w-48 h-48 object-contain mb-6" />
        <h2 className="text-2xl font-semibold text-[#175b46] mb-2">Your puja has been successfully booked!</h2>
        <p className="text-sm text-gray-600">We'll redirect you back to My Booking shortly.</p>
      </div>
    </div>
  )
}
