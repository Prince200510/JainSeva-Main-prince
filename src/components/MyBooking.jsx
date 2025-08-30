import { useState, useEffect, useRef } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { RoleManager } from '../utils/roleManager'

function MyBooking({ onBack, onLogout, onCalendar, onProfile }) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [generatingPdf, setGeneratingPdf] = useState(null)
  const [userRole, setUserRole] = useState('user')
  const [liveMap, setLiveMap] = useState({}) 
  const [startingMeetId, setStartingMeetId] = useState(null)
  const [stoppingMeetId, setStoppingMeetId] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [hostStartUrl, setHostStartUrl] = useState(null)
  const [preventCopy, setPreventCopy] = useState(false)
  const playersRef = useRef({})
  const ytApiReadyRef = useRef(false)
  const [openPlayers, setOpenPlayers] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [priestsMap, setPriestsMap] = useState({})

  
  const fetchPriest = async (phone) => {
    if (!phone) return null
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/auth/priest/?phone=${phone}`)
      if (!res.ok) return null
      return await res.json()
    } catch (err) {
      return null
    }
  }

  
  const loadYouTubeApi = () => {
    return new Promise((resolve) => {
      if (window.YT && window.YT.Player) {
        ytApiReadyRef.current = true
        return resolve(window.YT)
      }
      const existing = document.getElementById('youtube-iframe-api')
      if (existing) {
        const check = () => {
          if (window.YT && window.YT.Player) {
            ytApiReadyRef.current = true
            resolve(window.YT)
          } else setTimeout(check, 100)
        }
        return check()
      }
      const script = document.createElement('script')
      script.id = 'youtube-iframe-api'
      script.src = 'https://www.youtube.com/iframe_api'
      document.body.appendChild(script)
      
      const prev = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        ytApiReadyRef.current = true
        if (prev) prev()
        resolve(window.YT)
      }
    })
  }

  const createPlayer = async (elementId, videoId, opts = {}) => {
    if (!videoId) return null
    await loadYouTubeApi()
    try {
      const player = new window.YT.Player(elementId, {
        height: '100%',
        width: '100%',
        videoId,
        playerVars: {
          autoplay: opts.autoplay ? 1 : 0,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          origin: window.location.origin,
          mute: opts.mute || opts.autoplay ? 1 : 0,
        },
        events: {
          onReady: (e) => {
            if (opts.autoplay) e.target.playVideo()
          }
        }
      })
      playersRef.current[elementId] = player
      return player
    } catch (err) {
      return null
    }
  }

  
  const toggleFullscreen = async (containerId) => {
    try {
      const el = document.getElementById(containerId)
      if (!el) return
      
      const wrapper = el.parentElement || el
      if (!document.fullscreenElement) {
        if (wrapper.requestFullscreen) await wrapper.requestFullscreen()
        else if (wrapper.mozRequestFullScreen) await wrapper.mozRequestFullScreen()
        else if (wrapper.webkitRequestFullscreen) await wrapper.webkitRequestFullscreen()
        else if (wrapper.msRequestFullscreen) await wrapper.msRequestFullscreen()
      } else {
        if (document.exitFullscreen) await document.exitFullscreen()
        else if (document.mozCancelFullScreen) await document.mozCancelFullScreen()
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen()
      }
    } catch (e) {
      
    }
  }

  
  useEffect(() => {
    fetchBookings()
  }, [])

  
  
  useEffect(() => {
    const interval = setInterval(() => {
  fetchBookings(true).catch(() => {})
    }, 8000)
    return () => clearInterval(interval)
  }, [])

  
  const fetchBookings = async (suppressLoader = false) => {
    try {
      if (!suppressLoader) setLoading(true)
      
      
      const storedUser = localStorage.getItem('user')
      let phoneNumber = null
    let localUserRole = 'user' 
      let userTemple = null
      
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser)
          phoneNumber = userData.phone
      localUserRole = userData.role || 'user'
          userTemple = userData.temple

          
          if ((localUserRole === 'sub_admin' || localUserRole === 'admin') && !userTemple && phoneNumber) {
            try {
              const roleRes = await fetch('http://127.0.0.1:8000/api/auth/get-user-role/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: phoneNumber })
              })
              if (roleRes.ok) {
                const roleJson = await roleRes.json()
                if (roleJson.temple) {
                  userTemple = roleJson.temple
                  
                  try {
                    const updated = { ...(JSON.parse(storedUser) || {}), temple: userTemple, role: roleJson.role || localUserRole }
                    localStorage.setItem('user', JSON.stringify(updated))
                  } catch (e) {}
                }
              }
            } catch (e) {
            }
          }
          
          
          if (phoneNumber) {
            phoneNumber = phoneNumber.replace(/^\+91/, '')
          }
        } catch (e) {
        }
      }
      
      
  setUserRole(localUserRole)

  
  
  

      if (localUserRole === 'super_admin') {
        
        setBookings([])
      } else if (localUserRole === 'admin') {
        
        const response = await fetch(`http://127.0.0.1:8000/api/payments/all-bookings/`)
        const data = await response.json()

        if (Array.isArray(data)) {
          if (phoneNumber) {
            const normalizedPhone = String(phoneNumber).replace(/^\+91/, '')
            const filtered = data.filter(b => {
              const bPhone = String(b.customer_phone || b.phone || b.user_phone || '').replace(/^\+91/, '')
              return bPhone !== normalizedPhone
            })
            setBookings(filtered)
          } else {
            setBookings(data)
          }
        } else if (data.error) {
          setError(data.error)
          setBookings([])
        } else {
          setBookings([])
        }
      } else if (localUserRole === 'sub_admin' && userTemple) {
        
        const response = await fetch(`http://127.0.0.1:8000/api/payments/temple-bookings/${userTemple.id}/`)
        const data = await response.json()
        
        if (data.bookings) {
          setBookings(data.bookings)
        } else {
          setBookings([])
        }
  } else if (localUserRole === 'user') {
        
        if (!phoneNumber) {
          setError('Phone number not found. Please log in again.')
          setBookings([])
          setLoading(false)
          return
        }
        
        
        
        const response = await fetch(`http://127.0.0.1:8000/api/payments/user-bookings/?phone=${phoneNumber}`)
        const data = await response.json()
        
        
        if (Array.isArray(data)) {
          
          setBookings(data)
        } else if (data.error) {
          setError(data.error)
          setBookings([])
        } else {
          setBookings([])
        }
      } else {
        
        setError('Unable to determine user role. Please log in again.')
        setBookings([])
      }
    } catch (error) {
      setError('Failed to connect to server')
      setBookings([])
    } finally {
      if (!suppressLoader) setLoading(false)
    }
  }

  
  useEffect(() => {
    const map = {}
    bookings.forEach(b => {
      
      map[b.id] = !!(b.meet_started || b.is_live || b.meeting_live || b.zoom_live || b.meet_live)
    })
    setLiveMap(map)
    
    const hasEmbed = bookings.some(b => b.meet_started && b.meet_url && toEmbedUrl(b.meet_url) && toEmbedUrl(b.meet_url).includes('youtube.com/embed'))
    setPreventCopy(hasEmbed)
  }, [bookings])

  
  useEffect(() => {
    const phones = Array.from(new Set(bookings.map(b => b.priest_phone || b.creator_phone || (b.selected_item && (b.selected_item.priest_phone || b.selected_item.creator_phone)) ).filter(Boolean)))
    if (phones.length === 0) return
    const newMap = { ...priestsMap }
    phones.forEach(async (phone) => {
      if (newMap[phone]) return
      const p = await fetchPriest(phone)
      if (p) {
        newMap[phone] = p
        setPriestsMap({ ...newMap })
      }
    })
  }, [bookings])

  
  useEffect(() => {
    if (!preventCopy) return
    const onCopy = (e) => {
      try {
        e.preventDefault()
        if (e.clipboardData) e.clipboardData.setData('text/plain', '')
      } catch (err) {
        
      }
    }
    document.addEventListener('copy', onCopy)
    return () => document.removeEventListener('copy', onCopy)
  }, [preventCopy])

  
  useEffect(() => {
    return () => {
      try {
        Object.values(playersRef.current).forEach(p => {
          if (p && p.destroy) p.destroy()
        })
        playersRef.current = {}
      } catch (e) {}
    }
  }, [])

  
  useEffect(() => {
    const init = async () => {
      for (const b of bookings) {
        try {
          if (b.meet_started && b.meet_url) {
            const embed = toEmbedUrl(b.meet_url)
            if (embed && embed.includes('youtube.com/embed')) {
              const vidMatch = embed.match(/embed\/([^?&]+)/)
              const videoId = vidMatch ? vidMatch[1] : null
              const containerId = `yt-player-${b.id}`
              const el = document.getElementById(containerId)
              if (el && !playersRef.current[containerId]) {
                await createPlayer(containerId, videoId, { autoplay: false, mute: true })
              }
            }
          }
        } catch (e) {
        }
      }
    }
    init()
  }, [bookings])

  
  useEffect(() => {
    const manage = async () => {
      for (const idStr of Object.keys(openPlayers)) {
        const id = parseInt(idStr, 10)
        if (!openPlayers[id]) {
          
          const containerId = `yt-player-${id}`
          const p = playersRef.current[containerId]
          if (p && p.destroy) {
            p.destroy()
            delete playersRef.current[containerId]
          }
        } else {
          
          try {
            const booking = bookings.find(b => b.id === id)
            if (booking && booking.meet_url) {
              const embed = toEmbedUrl(booking.meet_url)
              const vidMatch = embed && embed.match(/embed\/([^?&]+)/)
              const vid = vidMatch ? vidMatch[1] : null
              const containerId = `yt-player-${id}`
              const el = document.getElementById(containerId)
              if (el) {
                const existingPlayer = playersRef.current[containerId]
                if (!existingPlayer) {
                  await createPlayer(containerId, vid, { autoplay: true, mute: true })
                } else {
                  
                  try {
                    if (existingPlayer.playVideo) existingPlayer.playVideo()
                    
                    if (existingPlayer.isMuted && existingPlayer.isMuted() && existingPlayer.mute) {
                      existingPlayer.mute()
                    }
                  } catch (e) {
                  }
                }
              }
            }
          } catch (e) {
          }
        }
      }
    }
    manage()
  }, [openPlayers, bookings])

  

  const handleStartMeet = async (booking) => {
    
    if (userRole !== 'sub_admin') return
    setStartingMeetId(booking.id)
    try {
  
  
  const viteApi = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE) ? import.meta.env.VITE_API_BASE : null
  const devProxyFallback = window.location.host.includes('5173') ? 'http://127.0.0.1:8000' : ''
  const apiBase = viteApi || devProxyFallback || ''
  const url = apiBase ? `${apiBase.replace(/\/$/, '')}/api/payments/meet/start/${booking.id}/` : `/api/payments/meet/start/${booking.id}/`
  
  let youtubeInput = window.prompt('Paste YouTube Live URL for this booking (or leave blank to start without a URL):')
  const payload = youtubeInput ? JSON.stringify({ youtube_url: youtubeInput }) : JSON.stringify({})
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload })

      if (!res.ok) {
        const text = await res.text()
        
        alert(`Failed to start meeting (status ${res.status}). See server logs.`)
        return
      }

      const json = await res.json()

      
      setLiveMap(prev => ({ ...prev, [booking.id]: true }))
      setBookings(prev => prev.map(b => b.id === booking.id ? ({
        ...b,
        meet_started: json.meet_started ?? true,
        meet_url: json.meet_url || json.meeting_url || b.meet_url || b.zoom_url || b.join_url || b.meeting_url
      }) : b))

  

      
      
      try {
        await fetchBookings(true)
      } catch (e) {
      }

      
      if (!successMessage) {
        setSuccessMessage('Meeting marked live. Users can now attend via the Attend Event button.')
      }
      setTimeout(() => setSuccessMessage(null), 4000)
    } catch (err) {
      alert('Failed to start meeting. Ensure the backend server is running and reachable at the API URL.')
    } finally {
      setStartingMeetId(null)
    }
  }

  const handleStopMeet = async (booking) => {
    if (userRole !== 'sub_admin') return
    if (!booking.meet_started) return
    if (!window.confirm('Stop this live meet? Users will no longer be able to attend.')) return
    setStoppingMeetId(booking.id)
    try {
      const viteApi = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE) ? import.meta.env.VITE_API_BASE : null
      const devProxyFallback = window.location.host.includes('5173') ? 'http://127.0.0.1:8000' : ''
      const apiBase = viteApi || devProxyFallback || ''
      const url = apiBase ? `${apiBase.replace(/\/$/, '')}/api/payments/meet/end/${booking.id}/` : `/api/payments/meet/end/${booking.id}/`
      const res = await fetch(url, { method: 'POST' })
      if (!res.ok) {
        const text = await res.text()
        alert('Failed to stop meeting.')
        return
      }
      const json = await res.json()
      
      setLiveMap(prev => ({ ...prev, [booking.id]: false }))
      setBookings(prev => prev.map(b => b.id === booking.id ? ({
        ...b,
        meet_started: false,
        meeting_end_time: json.meeting_end_time || new Date().toISOString()
      }) : b))
      setSuccessMessage('Meeting stopped.')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (e) {
      alert('Error stopping meeting.')
    } finally {
      setStoppingMeetId(null)
    }
  }

  const handleAttend = (booking) => {
    const isLive = !!liveMap[booking.id]
    const joinUrl = booking.meet_url || booking.zoom_url || booking.join_url || booking.meeting_url
    if (!isLive && !booking.meeting_end_time) {
      alert('Stream has not started yet. Please wait for the host to start the stream.')
      return
    }
    if (!joinUrl) {
      alert('No stream URL provided for this booking.')
      return
    }
    
    const embed = toEmbedUrl(joinUrl)
    if (embed && embed.includes('youtube.com/embed')) {
      
      setOpenPlayers(prev => ({ ...prev, [booking.id]: !prev[booking.id] }))
      return
    }
    
    window.open(joinUrl, '_blank')
  }

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString)
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: '2-digit'
      })
    } catch (error) {
      return dateString
    }
  }

  const formatCurrency = (amount) => {
    return `₹${parseFloat(amount).toFixed(2)}`
  }

  
  const toEmbedUrl = (url) => {
    if (!url) return null
    try {
      
      const cleaned = url.replace('m.youtube.com', 'www.youtube.com')
      
      if (cleaned.includes('youtube.com/embed/')) {
        
        
        const base = cleaned.includes('?') ? `${cleaned}&` : `${cleaned}?`
        const origin = window.location.origin
        return `${base}autoplay=1&mute=1&enablejsapi=1&origin=${encodeURIComponent(origin)}&modestbranding=1&rel=0&controls=1`
      }

      
      if (cleaned.includes('youtube.com/watch') && cleaned.includes('v=')) {
        const parsed = new URL(cleaned)
        const v = parsed.searchParams.get('v')
  if (v) return `https://www.youtube.com/embed/${v}?autoplay=1&mute=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
      }

      
      const ytShort = cleaned.match(/youtu\.be\/(.+?)(?:\?|$|\/)/)
  if (ytShort && ytShort[1]) return `https://www.youtube.com/embed/${ytShort[1]}?autoplay=1&mute=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&modestbranding=1&rel=0&controls=1`

      
      const pathMatch = cleaned.match(/youtube\.com\/(?:shorts|live)\/(.+?)(?:\?|$|\/)/)
  if (pathMatch && pathMatch[1]) return `https://www.youtube.com/embed/${pathMatch[1]}?autoplay=1&mute=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&modestbranding=1&rel=0&controls=1`

      
      try {
        const parsed2 = new URL(cleaned)
        if ((parsed2.hostname || '').includes('youtube')) {
          const v2 = parsed2.searchParams.get('v')
          if (v2) return `https://www.youtube.com/embed/${v2}?autoplay=1&mute=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&modestbranding=1&rel=0&controls=1`
        }
      } catch (e) {
        
      }

      return url
    } catch (e) {
      return url
    }
  }

  
  const getAge = (dob) => {
    if (!dob) return '-'
    try {
      const d = new Date(dob)
      if (isNaN(d.getTime())) return '-'
      const diff = Date.now() - d.getTime()
      const age = Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25))
      return age
    } catch (e) { return '-' }
  }

  const getPageTitle = () => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser)
        const userRole = userData.role || 'user'
        
        switch (userRole) {
          case 'super_admin':
            return 'All Bookings'
          case 'sub_admin':
            return 'Temple Bookings'
          case 'user':
          default:
            return 'My Bookings'
        }
      } catch (e) {
        return 'My Bookings'
      }
    }
    return 'My Bookings'
  }

  const getBookingListTitle = (count) => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser)
        const userRole = userData.role || 'user'
        
        switch (userRole) {
          case 'super_admin':
            return `All System Bookings (${count})`
          case 'sub_admin':
            return `Temple Bookings (${count})`
          case 'user':
          default:
            return `Your Bookings (${count})`
        }
      } catch (e) {
        return `Your Bookings (${count})`
      }
    }
    return `Your Bookings (${count})`
  }

  const generatePDF = async (booking) => {
    try {
      setGeneratingPdf(booking.id)
      
      
      const receiptContent = document.createElement('div')
      receiptContent.style.padding = '40px'
      receiptContent.style.fontFamily = 'Arial, sans-serif'
      receiptContent.style.backgroundColor = 'white'
      receiptContent.style.width = '600px'
      receiptContent.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #16a34a; margin: 0; font-size: 28px;">Jain Temple</h1>
          <h2 style="color: #666; margin: 5px 0; font-size: 20px;">Booking Receipt</h2>
          <hr style="border: 1px solid #16a34a; margin: 20px 0;">
        </div>
        
        <div style="margin-bottom: 25px;">
          <h3 style="color: #16a34a; margin-bottom: 15px; font-size: 18px;">Booking Details</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 40%;">Payment ID:</td>
              <td style="padding: 8px 0;">${booking.razorpay_payment_id || 'N/A'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Booking Date:</td>
              <td style="padding: 8px 0;">${formatDate(booking.booking_date)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Service Mode:</td>
              <td style="padding: 8px 0; text-transform: capitalize;">Online/Offline</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Selected Puja:</td>
              <td style="padding: 8px 0;">${booking.event_title || booking.temple_name || 'General Booking'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Amount Paid:</td>
              <td style="padding: 8px 0; font-size: 18px; font-weight: bold; color: #16a34a;">${formatCurrency(booking.amount)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Status:</td>
              <td style="padding: 8px 0;">
                <span style="background-color: #dcfce7; color: #16a34a; padding: 4px 12px; border-radius: 20px; font-size: 12px; text-transform: uppercase;">
                  ${booking.status}
                </span>
              </td>
            </tr>
          </table>
        </div>

        <div style="margin-bottom: 25px;">
          <h3 style="color: #16a34a; margin-bottom: 15px; font-size: 18px;">Customer Information</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 40%;">Name:</td>
              <td style="padding: 8px 0;">Customer Name</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Email:</td>
              <td style="padding: 8px 0;">customer@email.com</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Phone:</td>
              <td style="padding: 8px 0;">9653158177</td>
            </tr>
          </table>
        </div>

        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center; color: #666; font-size: 12px;">
          <p>Thank you for your booking!</p>
          <p>Generated on ${new Date().toLocaleDateString('en-IN')} at ${new Date().toLocaleTimeString('en-IN')}</p>
          <p style="margin-top: 15px; font-style: italic;">This is a computer generated receipt.</p>
        </div>
      `
      
      
      receiptContent.style.position = 'absolute'
      receiptContent.style.left = '-9999px'
      document.body.appendChild(receiptContent)
      
      
      const canvas = await html2canvas(receiptContent, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      })
      
      
      document.body.removeChild(receiptContent)
      
      
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgData = canvas.toDataURL('image/png')
      
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
      
      
      const fileName = `temple-booking-receipt-${booking.razorpay_payment_id || booking.id}.pdf`
      pdf.save(fileName)
      
    } catch (error) {
      alert('Failed to generate PDF receipt. Please try again.')
    } finally {
      setGeneratingPdf(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
        <div className="bg-white p-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-1">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-xl font-semibold text-gray-900">{getPageTitle()}</h1>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading your bookings...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
        <div className="bg-white p-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-1">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-xl font-semibold text-gray-900">{getPageTitle()}</h1>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center p-8">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Error Loading Bookings</h3>
            <p className="text-gray-600 mb-4">{error}</p>
            <button 
              onClick={fetchBookings}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    )
  }

  
  const currentBookings = bookings.filter(b => !b.meeting_end_time)
  const pastBookings = bookings.filter(b => !!b.meeting_end_time)

  
  const matchesSearch = (b) => {
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase()
    return [b.temple_name, b.event_title, b.customer_name, b.booking_date]
      .some(val => val && String(val).toLowerCase().includes(q))
  }
  const filteredCurrent = currentBookings.filter(matchesSearch)
  const filteredPast = pastBookings.filter(matchesSearch)

  
  const renderBookingCard = (booking) => {
    const isPast = !!booking.meeting_end_time
    const isAdminControl = userRole === 'admin' || userRole === 'sub_admin'

    
    if (isAdminControl) {
  const dateCandidate = isPast ? (booking.meeting_end_time || booking.event_date || booking.booking_date || booking.created_at) : (booking.event_date || booking.booking_date || booking.created_at)
      let displayDate = '-'
      if (dateCandidate) {
        const d = new Date(dateCandidate)
        if (!isNaN(d.getTime())) displayDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
      }
  
  const transactionId = booking.razorpay_payment_id || booking.razorpay_order_id || booking.transaction_id || booking.payment_id || booking.order_id || booking.razorpay_id || null
  const displayCustomerName = booking.customer_name || booking.customer || booking.name || ''
  const displayCustomerPhone = booking.customer_phone || booking.phone || booking.user_phone || ''
      return (
        <div key={booking.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="p-4 relative">
            {}
            <div className="absolute top-0 right-0 translate-y-[-20%] mr-0">
              <div className={`bg-[#638973] text-white text-[11px] px-3 py-1 rounded-b-md rounded-t-lg font-medium shadow-sm select-none ${isPast ? 'bg-emerald-700' : 'bg-orange-500'}`}>
                {isPast ? `Completed | ${displayDate}` : `Live | ${displayDate}`}
              </div>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 text-base truncate">{booking.event_title || booking.temple_name || 'Booking'}</h3>
                <p className="text-[13px] text-gray-600 mt-1 truncate">{booking.customer_name ? booking.customer_name.split(' ')[0] : 'Devotee'}</p>
              </div>

              {}
              <div className="flex flex-col items-end gap-2 w-56">
                <div className="text-sm text-gray-500">{displayDate}</div>
                <div className="w-full text-right mt-1">
                  <div className="text-sm text-gray-600"><span className="font-medium text-gray-800">Txn:</span> <span className="ml-1">{transactionId || '-'}</span></div>
                  <div className="text-sm text-gray-600"><span className="font-medium text-gray-800">Name:</span> <span className="ml-1">{displayCustomerName || '-'}</span></div>
                  <div className="text-sm text-gray-600"><span className="font-medium text-gray-800">Number:</span> <span className="ml-1">{displayCustomerPhone || '-'}</span></div>
                </div>

                {}
                {!isPast && (
                  <div className="mt-2 w-full">
                    {booking.meet_started ? (
                      <button onClick={() => handleStopMeet(booking)} disabled={stoppingMeetId === booking.id} className={`w-full px-4 py-2 rounded-lg text-sm font-medium ${stoppingMeetId === booking.id ? 'bg-gray-300 text-gray-600' : 'bg-red-500 text-white hover:bg-red-600'}`}>{stoppingMeetId === booking.id ? 'Stopping...' : 'Stop Meet'}</button>
                    ) : (
                      <button onClick={() => handleStartMeet(booking)} disabled={startingMeetId === booking.id} className={`w-full px-4 py-2 rounded-lg text-sm font-medium ${startingMeetId === booking.id ? 'bg-gray-300 text-gray-600' : 'bg-orange-500 text-white hover:bg-orange-600'}`}>{startingMeetId === booking.id ? 'Starting...' : 'Start Meet'}</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )
    }
    const getDisplayDate = () => {
      const dateCandidate = isPast ? (booking.meeting_end_time || booking.event_date || booking.booking_date || booking.created_at) : (booking.event_date || booking.booking_date || booking.created_at)
      if (!dateCandidate) return '-'
      const d = new Date(dateCandidate)
      if (isNaN(d.getTime())) return '-'
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
    }
    
    const extractYouTubeId = (url) => {
      if (!url) return null
      try {
        const embed = toEmbedUrl(url)
        const match = embed.match(/embed\/([^?&]+)/)
        return match ? match[1] : null
      } catch (e) { return null }
    }
    const youTubeId = extractYouTubeId(booking.meet_url)
    const thumb = youTubeId ? `https://img.youtube.com/vi/${youTubeId}/hqdefault.jpg` : null
    
    let durationLabel = null
    if (booking.meeting_start_time && booking.meeting_end_time) {
      try {
        const start = new Date(booking.meeting_start_time)
        const end = new Date(booking.meeting_end_time)
        const diffMs = Math.max(0, end - start)
        const totalSec = Math.floor(diffMs / 1000)
        const h = Math.floor(totalSec / 3600)
        const m = Math.floor((totalSec % 3600) / 60)
        const s = totalSec % 60
        durationLabel = h > 0 ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`
      } catch (e) {}
    }
    
    let deletionNotice = null
    if (isPast && booking.meeting_end_time) {
      try {
        const end = new Date(booking.meeting_end_time)
        const now = new Date()
        let daysElapsed = Math.floor((now - end) / (1000*60*60*24))
        if (daysElapsed < 0) daysElapsed = 0
        const daysLeft = Math.max(0, 30 - daysElapsed)
        deletionNotice = daysLeft > 0 ? `This video will be deleted after ${daysLeft} day${daysLeft===1?'':'s'}` : 'Recording no longer guaranteed after 30 days'
      } catch (e) {}
    }
    return (
      <div key={booking.id} className="mb-6">
        <div className="bg-white rounded-2xl border border-[#DADADA] relative p-4">
        {}
          <div className="absolute -top-px right-0">
            <div className="bg-[#638973] text-white text-[11px] px-3 py-1 rounded-b-md rounded-t-lg font-medium shadow-sm select-none">
              {isPast ? `Completed | ${getDisplayDate()}` : `Booked | ${getDisplayDate()}`}
            </div>
          </div>
        <div className="flex items-start gap-4">
          {}
          {(() => {
            const phone = booking.priest_phone || booking.creator_phone || (booking.selected_item && (booking.selected_item.priest_phone || booking.selected_item.creator_phone))
            const priest = phone ? priestsMap[phone] : null
            const photo = priest?.photo || priest?.image_url || booking.image_url || booking.temple_image || null
            const displayName = priest?.name || booking.priest_name || booking.creator_name || booking.temple_name || 'Priest'
            const age = priest?.dob ? getAge(priest.dob) : (booking.priest_dob ? getAge(booking.priest_dob) : null)
            return (
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 relative flex-shrink-0">
                {photo ? (
                  <img src={photo} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-500 text-xs font-semibold">
                    {(displayName || 'PR').slice(0,2).toUpperCase()}{age ? <span className="ml-0.5 lowercase">{age}</span> : ''}
                  </div>
                )}
                <div className="absolute bottom-1 left-1 bg-[#FFD646] text-[11px] font-semibold text-black px-2 py-[2px] rounded-full flex items-center gap-1 shadow-sm">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.802 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.802-2.034a1 1 0 00-1.175 0l-2.802 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
                  <span>4.0</span>
                </div>
              </div>
            )
          })()}
          {}
          <div className="flex-1 min-w-0">
            {(() => {
              const phone = booking.priest_phone || booking.creator_phone || (booking.selected_item && (booking.selected_item.priest_phone || booking.selected_item.creator_phone))
              const priest = phone ? priestsMap[phone] : null
              const displayName = priest?.name || booking.priest_name || booking.creator_name || booking.temple_name || 'Priest'
              const age = priest?.dob ? getAge(priest.dob) : (booking.priest_dob ? getAge(booking.priest_dob) : null)
              const yearsExp = priest?.years_experience || booking.years_experience || booking.priest_experience || null
              const language = priest?.language || booking.language || 'Sindhi'
              
              const templeTiming = priest?.assigned_temple?.timing
              const rawTiming = booking.event_time || booking.time || booking.timing
              function normalizeTiming(str){ if(!str) return ''; let s=str.trim().replace(/\s+/g,' '); s=s.replace(/\bto\b/i,'-'); s=s.replace(/\s*(am|pm)\b/gi,(m)=>m.toLowerCase()); s=s.replace(/\s*-\s*/,' - '); return s }
              const timing = normalizeTiming(templeTiming)||normalizeTiming(rawTiming)||'9:00am - 6:00pm'
              const customerPhone = booking.customer_phone || booking.phone || ''
              const address = booking.address || booking.location || booking.temple_name || booking.event_title || 'Temple Address'
              return (
                <div>
                  <h3 className="font-semibold text-[#1A1A1A] text-[15px] leading-snug tracking-tight truncate mb-1">{displayName}{age ? ` | ${age} Years` : ''}</h3>
                  <div className="text-[12px] text-[#222] leading-snug mb-2 flex flex-wrap gap-x-1">
                    <span className="whitespace-nowrap">• {booking.event_title || 'Snatra Puja'}</span>
                    <span className="whitespace-nowrap">• {language}</span>
                    {yearsExp && <span className="whitespace-nowrap">• {yearsExp} Years of Exp</span>}
                  </div>
                  <div className="flex items-center gap-4 text-[12px] text-[#222]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E6F2EC] text-[#638973]" aria-hidden="true">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth="1.7"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 7v5.2l3 1.8"/></svg>
                      </span>
                      <span className="truncate leading-snug">{timing}</span>
                    </div>
                    {customerPhone && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E6F2EC] text-[#638973]" aria-hidden="true">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M2 5.5c0-.828.67-1.5 1.497-1.5h2.061c.663 0 1.24.43 1.44 1.066l.772 2.463a1.5 1.5 0 01-.347 1.45l-1.094 1.18a.75.75 0 00-.12.86c.682 1.362 1.818 2.498 3.18 3.18a.75.75 0 00.86-.12l1.18-1.094a1.5 1.5 0 011.45-.347l2.463.772c.636.2 1.066.777 1.066 1.44v2.06A1.5 1.5 0 0118.5 20h-1C9.596 20 4 14.404 4 7.5v-2A1.5 1.5 0 015.5 4h.25"/></svg>
                        </span>
                        <span className="leading-snug">{customerPhone}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-start gap-2 text-[12px] text-[#222] mt-3">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E6F2EC] text-[#638973]" aria-hidden="true">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M12 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M19 10.5c0 7-7 11-7 11s-7-4-7-11a7 7 0 1 1 14 0Z"/></svg>
                    </span>
                    <span className="leading-snug truncate">{address}</span>
                  </div>
                </div>
              )
            })()}
          </div>
        </div>
        {}
        {((isPast && booking.meet_url) || (!isPast && liveMap[booking.id])) && (
          <div className="mt-3">
            <h4 className="text-sm font-semibold text-gray-900 mb-2">{isPast ? 'Puja Recording' : 'Live Puja'}</h4>
            {!isAdminControl && isPast && booking.meet_url && !openPlayers[booking.id] && thumb && (
              <div className="relative rounded-xl overflow-hidden group cursor-pointer border border-gray-200" onClick={() => setOpenPlayers(prev => ({ ...prev, [booking.id]: true }))}>
                <img src={thumb} alt="Recording thumbnail" className="w-full h-44 object-cover" />
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <div className="w-14 h-14 bg-white/85 backdrop-blur rounded-full flex items-center justify-center group-hover:scale-105 transition">
                    <svg className="w-7 h-7 text-emerald-600" fill="currentColor" viewBox="0 0 20 20"><path d="M6.5 5.5l7 4.5-7 4.5v-9z"/></svg>
                  </div>
                </div>
                {durationLabel && (
                  <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded">
                    {durationLabel}
                  </div>
                )}
              </div>
            )}
            {}
            {!isAdminControl && booking.meet_url && ((isPast && openPlayers[booking.id]) || (!isPast && liveMap[booking.id])) && (() => {
              const embed = toEmbedUrl(booking.meet_url)
              if (embed && embed.includes('youtube.com/embed')) {
                const vidMatch = embed.match(/embed\/([^?&]+)/)
                const videoId = vidMatch ? vidMatch[1] : null
                const containerId = `yt-player-${booking.id}`
                return (
                  <div className="mt-2 w-full aspect-w-16 aspect-h-9 rounded-lg overflow-hidden relative bg-black" onContextMenu={(e) => e.preventDefault()}>
                    <div id={containerId} style={{ width: '100%', height: '100%' }} />
                    <div className="absolute inset-0 flex items-end justify-end p-2">
                      <div className="bg-black/50 rounded px-2 py-1 flex items-center gap-2 text-xs">
                        <button onClick={async () => { const p = playersRef.current[containerId] || await createPlayer(containerId, videoId, { autoplay: true, mute: true }); if (p && p.playVideo) p.playVideo() }} className="text-white">Play</button>
                        <button onClick={() => { const p = playersRef.current[containerId]; if (p && p.pauseVideo) p.pauseVideo() }} className="text-white">Pause</button>
                        <button onClick={() => { const p = playersRef.current[containerId]; if (p && p.unMute) { p.unMute(); if (p.playVideo) p.playVideo() } }} className="text-white">Unmute</button>
                        <button onClick={() => toggleFullscreen(containerId)} className="text-white">Fullscreen</button>
                      </div>
                    </div>
                  </div>
                )
              }
              return null
            })()}
            {}
            {isPast && booking.meet_url && (
              <div className="mt-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1 pr-2">
                    <p className="text-sm font-medium text-gray-900 truncate">{booking.event_title || 'Puja full recording'}</p>
                    {deletionNotice && <p className="text-[11px] text-red-600 mt-1">{deletionNotice}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => window.open(booking.meet_url, '_blank')} className="p-2 rounded-full hover:bg-gray-100 text-gray-500" title="Download recording">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4"/></svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto">
      {}
  <div className="bg-white p-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-1">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-xl font-semibold text-gray-900">{getPageTitle()}</h1>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center space-x-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="text-sm font-medium">Logout</span>
          </button>
        </div>
      </div>

      {successMessage && (
        <div className="mx-4 mt-3">
          <div className="bg-green-50 border-l-4 border-green-400 text-green-700 p-3 rounded flex items-center justify-between">
            <div>{successMessage}</div>
            {hostStartUrl && (
              <div className="ml-4">
                <button onClick={() => window.open(hostStartUrl, '_blank')} className="px-3 py-1 bg-green-600 text-white rounded">
                  Open Host Window
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {error ? (
          <div className="text-center p-8">
            <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
            <p className="text-gray-600 mb-4">{error}</p>
            <button 
              onClick={onBack}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              Back to Dashboard
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center p-8">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a1 1 0 011-1h6a1 1 0 011 1v4h3a1 1 0 011 1v9a1 1 0 01-1-1V8a1 1 0 011-1h3z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Bookings Yet</h3>
            <p className="text-gray-600 mb-4">You haven't made any bookings yet.</p>
            <button 
              onClick={onBack}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              Explore Temples
            </button>
          </div>
        ) : (
          <div className="p-4 space-y-6">
            {}

            {filteredCurrent.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">Current Bookings ({filteredCurrent.length})</h2>
                {filteredCurrent.map(renderBookingCard)}
              </div>
            )}
            {filteredPast.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900">Previous Bookings ({filteredPast.length})</h2>
                {filteredPast.map(renderBookingCard)}
              </div>
            )}
            {filteredCurrent.length === 0 && filteredPast.length === 0 && (
              <div className="text-center py-8 text-gray-500 text-sm">No bookings found.</div>
            )}
          </div>
        )}
      </div>

      {}
      <div className="fixed bottom-0 left-1/2 transform -translate-x-1/2 w-full max-w-md bg-white border-t border-[#F2F2F2] shadow-lg z-50">
        <div className="flex justify-around items-center px-4 py-3">
          {}
          <button onClick={onBack} className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <img 
              src="/navbar/temple_6253597 1.png" 
              alt="Mandir" 
              className="w-7 h-7 group-hover:brightness-0 group-hover:sepia group-hover:saturate-[5] group-hover:hue-rotate-[120deg] transition-all duration-200"
            />
          </button>
          
          {}
          <button className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <div className="relative">
              <img 
                src="/navbar/mybooking.png" 
                alt="My Bookings" 
                className="w-7 h-7"
                style={{ filter: 'brightness(0) saturate(100%) invert(60%) sepia(15%) saturate(1135%) hue-rotate(81deg) brightness(91%) contrast(88%)' }}
              />
              {}
            </div>
            <span className="text-xs font-semibold tracking-wide" style={{ color: '#638973' }}>My Bookings</span>
          </button>
          
          {}
          <button onClick={onCalendar} className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <img 
              src="/navbar/calendar_684806 1.png" 
              alt="Calendar" 
              className="w-7 h-7 group-hover:brightness-0 group-hover:sepia group-hover:saturate-[5] group-hover:hue-rotate-[120deg] transition-all duration-200"
            />
          </button>
          
          {}
          <button onClick={onProfile} className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <svg className="w-7 h-7 text-gray-600 group-hover:text-[#00B383] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </button>
        </div>
      </div>
  {}
      </div>
    )
  }

  export default MyBooking