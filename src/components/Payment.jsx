import { useState, useEffect } from 'react'
import { razorpayConfig, loadRazorpay } from '../config/razorpay'
import { cookieCache } from '../utils/cookieCache'
import PaymentSuccess from './PaymentSuccess'


async function fetchPriest(phone) {
  try {
    const cached = cookieCache.get('priest_' + phone)
    if (cached) return cached
    const res = await fetch(`http://127.0.0.1:8000/api/auth/priest/?phone=${phone}`);
    if (!res.ok) {
      throw new Error('Priest not found');
    }
    const json = await res.json();
    cookieCache.set('priest_' + phone, json, 300)
    return json;
  } catch (err) {
    return null;
  }
}


function getAge(dob) {
  if (!dob) return null
  const d = new Date(dob)
  if (isNaN(d.getTime())) return null
  const diff = Date.now() - d.getTime()
  const ageDt = new Date(diff)
  return Math.abs(ageDt.getUTCFullYear() - 1970)
}


function Payment({ onBack, bookingData, selectedItem, onPaymentSuccess }) {
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [priest, setPriest] = useState(null)
  const [showSuccess, setShowSuccess] = useState(false)

  
  const itemTotal = selectedItem?.price ? parseFloat(selectedItem.price) : 1499
  const discount = Math.min(80, itemTotal * 0.05)
  const platformFee = Math.max(40, itemTotal * 0.03)
  const finalAmount = Math.max(itemTotal - discount + platformFee, 100)

  useEffect(() => {
    loadRazorpay()
    
  
  setPriest(null)
    
    const phoneCandidates = []
    if (selectedItem) {
      
      if (selectedItem.priest_phone) phoneCandidates.push(selectedItem.priest_phone)
      if (selectedItem.phone) phoneCandidates.push(selectedItem.phone)
      if (selectedItem.creator_phone) phoneCandidates.push(selectedItem.creator_phone)
      
      if (selectedItem.raw) {
        if (selectedItem.raw.creator_phone) phoneCandidates.push(selectedItem.raw.creator_phone)
        if (selectedItem.raw.creator && selectedItem.raw.creator.phone) phoneCandidates.push(selectedItem.raw.creator.phone)
        if (selectedItem.raw.priest_phone) phoneCandidates.push(selectedItem.raw.priest_phone)
      }
    }

    
    if (bookingData) {
      if (bookingData.priest_phone) phoneCandidates.push(bookingData.priest_phone)
      if (bookingData.phone) phoneCandidates.push(bookingData.phone)
      if (bookingData.creator_phone) phoneCandidates.push(bookingData.creator_phone)
    }

    
    const templeCandidates = []
    if (selectedItem) {
      
      if (selectedItem.temple) templeCandidates.push(typeof selectedItem.temple === 'object' ? selectedItem.temple.id : selectedItem.temple)
      if (selectedItem.temple_id) templeCandidates.push(selectedItem.temple_id)
      if (selectedItem.raw) {
        if (selectedItem.raw.temple_id) templeCandidates.push(selectedItem.raw.temple_id)
        if (selectedItem.raw.temple && selectedItem.raw.temple.id) templeCandidates.push(selectedItem.raw.temple.id)
        if (selectedItem.raw.venue && selectedItem.raw.venue.temple_id) templeCandidates.push(selectedItem.raw.venue.temple_id)
      }
      if (selectedItem.venue && selectedItem.venue.temple_id) templeCandidates.push(selectedItem.venue.temple_id)
    }
    if (bookingData) {
      if (bookingData.temple) templeCandidates.push(typeof bookingData.temple === 'object' ? bookingData.temple.id : bookingData.temple)
      if (bookingData.temple_id) templeCandidates.push(bookingData.temple_id)
      if (bookingData.raw && bookingData.raw.temple_id) templeCandidates.push(bookingData.raw.temple_id)
    }

  const templeId = templeCandidates.find(Boolean)
  const hasTempleInfo = templeCandidates.some(Boolean)

  let phone = phoneCandidates.find(Boolean)
    
    if (!phone) {
      try {
        const devPhone = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_DEV_PRIEST_PHONE) ? import.meta.env.VITE_DEV_PRIEST_PHONE : null
        const host = typeof window !== 'undefined' ? window.location.hostname : ''
        if (devPhone) {
          phone = devPhone
        } else if (host && (host.includes('localhost') || host.includes('127.0.0.1') || host.includes('0.0.0.0'))) {
          phone = '9653158177'
        }
      } catch (e) {
        
      }
    }

  
  if (templeId) {
      fetch(`http://127.0.0.1:8000/api/auth/temple-priest/${templeId}/`).then(async (res) => {
        if (!res.ok) {
          setPriest(null)
          return
        }
        try {
          const json = await res.json()
          
          setPriest(json)
        } catch (e) {
          setPriest(null)
        }
      }).catch(async (err) => {
        setPriest(null)
      })
    } else if (!hasTempleInfo && phone) {
      fetchPriest(phone).then((p) => {
        setPriest(p)
      })
    } else {
      
      if (selectedItem && (selectedItem.priest || (selectedItem.raw && selectedItem.raw.priest))) {
        const nestedPriest = selectedItem.priest || selectedItem.raw.priest
        setPriest(nestedPriest)
      } else {
        
        setTimeout(() => {
          try {
            const laterTemple = (selectedItem && (selectedItem.temple || selectedItem.temple_id)) || (bookingData && (bookingData.temple || bookingData.temple_id))
            if (laterTemple) {
              const resolved = typeof laterTemple === 'object' ? laterTemple.id : laterTemple
              if (!phone) {
                fetch(`http://127.0.0.1:8000/api/auth/temple-priest/${resolved}/`).then(res=>res.ok?res.json():null).then(j=>{ if (j) setPriest(j) }).catch(()=>{})
              }
            }
          } catch(e){}
        }, 120)
        setPriest(null)
      }
    }
  }, [selectedItem, bookingData])

  
  const displayName = priest?.name || selectedItem?.name || selectedItem?.title || 'Priest Name'
  const displayAge = priest?.dob ? getAge(priest.dob) : (selectedItem?.age || bookingData?.age || null)
  const displayExperience = priest?.years_experience ?? bookingData?.years_experience ?? selectedItem?.years_experience ?? null
  const displayLanguage = priest?.language || bookingData?.language || selectedItem?.language || 'Sindhi'
  
  const templeTiming = priest?.assigned_temple?.timing
  const rawTiming = priest?.timing || selectedItem?.timing || selectedItem?.time || (selectedItem?.raw && selectedItem.raw.time) || bookingData?.time
  
  function normalizeTiming(str) {
    if (!str) return ''
    let s = str.trim()
    
    s = s.replace(/\s+/g,' ')
    
    s = s.replace(/\bto\b/i,'-')
    
    s = s.replace(/\s*(am|pm)\b/gi, (m)=> m.toLowerCase())
    s = s.replace(/\s*-/,' - ')
    return s
  }
  const displayTiming = normalizeTiming(templeTiming) || normalizeTiming(rawTiming) || '8:00am - 6:00pm'
  
  const displayAddress = (selectedItem && (selectedItem.address || selectedItem.location || (selectedItem.raw && (selectedItem.raw.address || selectedItem.raw.location)))) || bookingData?.location || (priest && priest.assigned_temple && (priest.assigned_temple.address || priest.assigned_temple.location)) || 'Prerna Sadan,Shantinath Jain Temple, Mumbai'

  const makeAbsolute = (u) => {
    if (!u) return ''
  if (typeof u !== 'string') return ''
  const trimmed = u.trim()
  if (!trimmed) return ''
  if (/^data:\s*;base64,?\s*=?$/i.test(trimmed)) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('//')) return window.location.protocol + trimmed
  return `http://127.0.0.1:8000${trimmed.startsWith('/') ? '' : '/'}${trimmed}`
  }
  const [imageCandidates, setImageCandidates] = useState([])
  const [imageIndex, setImageIndex] = useState(0)
  const [imageSrc, setImageSrc] = useState('')

  useEffect(() => {
    const list = []
    const push = (v) => { const a = makeAbsolute(v); if (a) list.push(a) }

    if (priest) {
      push(priest.photo)
      push(priest.image_url)
      if (priest.assigned_temple) {
        push(priest.assigned_temple.priest_photo)
        push(priest.assigned_temple.photo)
        push(priest.assigned_temple.image_url)
      }
    }

    push(selectedItem?.image_url)
    push(selectedItem?.imageUrl)
    if (selectedItem?.raw) {
      push(selectedItem.raw.image_url)
      push(selectedItem.raw.imageUrl)
    }
    push(selectedItem?.image)
    push(selectedItem?.thumbnail)
    push(selectedItem?.img)

    const uniq = Array.from(new Set(list))
    setImageCandidates(uniq)
    setImageIndex(0)
    setImageSrc(uniq[0] || '')
    setImageError(false)
  }, [priest, selectedItem, bookingData])

  const paymentMethods = {
    upi: [
      { id: 'gpay', name: 'Google Pay', icon: '/payment/google-pay-icon.png' },
      { id: 'phonepe', name: 'PhonePe', icon: '/payment/phonepe.jpeg' },
      { id: 'paytm', name: 'Paytm', icon: '/payment/paytm.jpg' }
    ],
    others: [
      { id: 'cards', name: 'Credit & Debit Cards', icon: '/payment/debit.png' }
    ]
  }

  
  const PaymentMethodRow = ({ method, selected }) => (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={() => setSelectedPaymentMethod(method.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedPaymentMethod(method.id) } }}
      className={`flex items-center justify-between w-full h-16 px-4 bg-white border rounded-lg cursor-pointer select-none transition-all duration-150
        ${selected ? 'border-green-600 shadow-[0_0_0_1px_rgba(22,163,74,0.3)]' : 'border-[#E4E4E4] hover:border-gray-400'}
      `}
    >
      <div className="flex items-center gap-4 overflow-hidden">
        <div className="w-9 h-9 flex items-center justify-center overflow-hidden shrink-0">
          {method.icon && (
            <img
              src={method.icon}
              alt={method.name}
              className="w-full h-full object-contain"
              loading="eager"
              onError={(e)=>{ e.currentTarget.style.opacity='0.25' }}
            />
          )}
        </div>
        <span className="font-medium text-[15px] text-gray-900 leading-none tracking-tight">{method.name}</span>
      </div>
      <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition-colors ${selected ? 'border-green-600' : 'border-gray-300'}`}>
        <div className={`w-2.5 h-2.5 rounded-full ${selected ? 'bg-green-600 scale-100' : 'scale-0'} transition-transform`}></div>
      </div>
    </div>
  )

  const handlePayment = async () => {
    if (!selectedPaymentMethod) return
    
    setIsProcessing(true)
    
    try {
      const roundedFinalAmount = Math.round(finalAmount)
      
      
      const orderResponse = await fetch('http://127.0.0.1:8000/api/payments/create-order/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: roundedFinalAmount * 100, 
          currency: 'INR',
          receipt: `booking_${Date.now()}`
        })
      })
      
      const orderData = await orderResponse.json()
      
      if (!orderData.success) {
        throw new Error(orderData.error || 'Failed to create order')
      }

      
      const options = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency,
        name: razorpayConfig.name,
        description: `${bookingData?.selectedPuja || 'Temple Booking'} - ${selectedItem?.title || selectedItem?.name || 'Temple'}`,
        order_id: orderData.order_id,
        handler: function (response) {
          
          handlePaymentSuccess(response, orderData.order_id)
        },
        prefill: {
          name: bookingData?.name || '',
          email: bookingData?.email || '',
          contact: bookingData?.phoneNumber || ''
        },
        theme: razorpayConfig.theme,
        modal: {
          ondismiss: function() {
            setIsProcessing(false)
          }
        }
      }


      if (window.Razorpay) {
        const rzp = new window.Razorpay(options)
        rzp.on('payment.failed', function (response) {
          alert(`Payment failed: ${response.error.description}`)
          setIsProcessing(false)
        })
        rzp.open()
      } else {
        
        const loaded = await loadRazorpay()
        if (loaded) {
          const rzp = new window.Razorpay(options)
          rzp.on('payment.failed', function (response) {
            alert(`Payment failed: ${response.error.description}`)
            setIsProcessing(false)
          })
          rzp.open()
        } else {
          throw new Error('Unable to load Razorpay')
        }
      }
      
    } catch (error) {
      alert(`Payment failed: ${error.message}`)
      setIsProcessing(false)
    }
  }

  const handlePaymentSuccess = async (response, orderId) => {
    try {
      
      
      const paymentData = {
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_order_id: orderId || response.razorpay_order_id,
        razorpay_signature: response.razorpay_signature,
        booking_data: bookingData,
        selected_item: selectedItem,
        amount: Math.round(finalAmount) * 100 
      }
      
      
      const callbackResponse = await fetch('http://127.0.0.1:8000/api/payments/callback/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData)
      })
      
      const callbackData = await callbackResponse.json()
      
      setIsProcessing(false)
      
      if (callbackData.success) {
        
  // Show success screen then navigate back to My Booking
  setShowSuccess(true)
      } else {
        throw new Error(callbackData.error || 'Payment verification failed')
      }
      
    } catch (error) {
      alert('Payment completed but verification failed. Please contact support with your payment ID: ' + response.razorpay_payment_id)
      setIsProcessing(false)
    }
  }

  
  

  return (
  <>
    {showSuccess && (
      <PaymentSuccess onClose={() => {
        setShowSuccess(false)
        try{ localStorage.setItem('booking.reset', String(Date.now())) }catch(e){}
        if (onPaymentSuccess) onPaymentSuccess()
        else onBack && onBack()
      }} />
    )}
  <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto">
      {}
      <div className="bg-white p-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <button onClick={() => { try{ localStorage.setItem('booking.reset', String(Date.now())) }catch(e){} setImageError(false); setSelectedPaymentMethod(''); setPriest(null); onBack && onBack(); }} className="p-1">
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-lg font-medium text-gray-900">Payment</h1>
        </div>
      </div>

      {}
      

      <div className="flex-1 p-4">
        {}
  <div className="bg-white rounded-2xl p-4 mb-8 border border-[#DADADA] relative">
          {bookingData?.serviceMode === 'online' && (
            <div className="absolute top-0 right-0 bg-[#638973] text-white text-xs font-medium py-0 rounded-bl-3xl rounded-tr-xl shadow-sm hover:brightness-95 transition-all select-none">
              <div className="bg-[#638973] text-white text-[12px] px-4 py-1 rounded-b-md rounded-t-lg font-medium tracking-tight shadow-sm">
                Online
              </div>
            </div>
          )}
          <div className="flex items-start gap-4">
            {}
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 relative flex-shrink-0">
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={() => {
                    const next = imageIndex + 1
                    if (next < imageCandidates.length) {
                      setImageIndex(next)
                      setImageSrc(imageCandidates[next])
                    } else {
                      setImageError(true)
                    }
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-200">
                  <svg className="w-8 h-8 text-orange-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2L2 7v10c0 5.55 3.84 9.95 9 11 5.16-1.05 9-5.45 9-11V7l-10-5z"/></svg>
                </div>
              )}
              <div className="absolute bottom-1 left-1 bg-[#FFD646] text-[11px] font-semibold text-black px-2 py-[2px] rounded-full flex items-center gap-1 shadow-sm">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.802 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.802-2.034a1 1 0 00-1.175 0l-2.802 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
                <span>4.3</span>
              </div>
            </div>
            {}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-[#1A1A1A] text-[16px] leading-snug tracking-tight mb-1 truncate">
                {displayName} {displayAge ? `| ${displayAge} Years` : ''}
              </h3>
              <div className="text-[13px] text-[#222] leading-snug mb-2 flex flex-wrap gap-x-1">
                {bookingData?.selectedPuja && (
                  <span className="whitespace-nowrap">• {bookingData.selectedPuja}</span>
                )}
                <span className="whitespace-nowrap">• {displayLanguage}</span>
                {displayExperience && (
                  <span className="whitespace-nowrap">• {displayExperience} Years of Exp</span>
                )}
              </div>
              {}
              <div className="flex items-center gap-2 text-[13px] text-[#222]">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E6F2EC] text-[#638973]" aria-hidden="true">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth="1.7"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 7v5.2l3 1.8"/></svg>
                </span>
                <span className="truncate leading-snug">{displayTiming}</span>
              </div>
            </div>
          </div>
          {}
          <div className="flex items-start gap-2 text-[13px] text-[#222] mt-3">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E6F2EC] text-[#638973]" aria-hidden="true">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M19 10.5c0 7-7 11-7 11s-7-4-7-11a7 7 0 1 1 14 0Z"/></svg>
            </span>
            <span className="leading-snug truncate">{displayAddress}</span>
          </div>
        </div>

         {}
         <div className="mb-8">
          <h3 className="text-[15px] font-semibold text-gray-900 mb-3 tracking-tight">UPI</h3>
          <div className="flex flex-col gap-3">
            {paymentMethods.upi.map(method => (
              <PaymentMethodRow key={method.id} method={method} selected={selectedPaymentMethod === method.id} />
            ))}
          </div>
        </div>

        {}
        <div className="mb-8">
          <h3 className="text-[15px] font-semibold text-gray-900 mb-3 tracking-tight">Others</h3>
          <div className="flex flex-col gap-3">
            {paymentMethods.others.map(method => (
              <PaymentMethodRow key={method.id} method={method} selected={selectedPaymentMethod === method.id} />
            ))}
          </div>
        </div>

        {}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Cost Breakdown</h3>
          <div className="bg-white rounded-xl p-4 border border-gray-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Item total</span>
              <span className="font-medium text-gray-900">₹ {Math.round(itemTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Total discount</span>
              <span className="font-medium text-[#638973]">-₹ {Math.round(discount)}</span>
            </div>
            <div className="border-t border-dashed border-gray-300 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Platform Fee</span>
                <span className="font-medium text-gray-900">₹ {Math.round(platformFee)}</span>
              </div>
            </div>
            <div className="border-t border-dashed border-gray-300 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-lg font-medium text-gray-900">Amount to be paid</span>
                <span className="text-lg font-bold text-gray-900">₹ {Math.round(finalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {}
      <div className="p-4 bg-white border-t border-gray-100">
        <button
          onClick={handlePayment}
          disabled={!selectedPaymentMethod || isProcessing}
          className={`w-full py-4 rounded-xl font-medium text-lg transition-colors ${
            selectedPaymentMethod && !isProcessing
              ? 'bg-[#638973] text-white hover:bg-[#4a6f5a]'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
        >
          {isProcessing ? (
            <div className="flex items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Processing...
            </div>
          ) : (
            'Pay'
          )}
        </button>
      </div>
    </div>
  </>
  )
}

export default Payment
