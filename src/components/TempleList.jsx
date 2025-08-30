import { useState, useEffect } from 'react'
import { RoleManager } from '../utils/roleManager'
import { cookieCache } from '../utils/cookieCache'

function TempleList({ onBack, onNavigateToBooking, onCalendar, onBookingSelect, onLogout, onProfile, onPanditDetails }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [temples, setTemples] = useState([])
  const [events, setEvents] = useState([])
  const [priestsMap, setPriestsMap] = useState({})
  const [userBookings, setUserBookings] = useState([])
  const [userRole, setUserRole] = useState('user')
  const [userTemple, setUserTemple] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  const [revenues, setRevenues] = useState({})
  const [revenueLoading, setRevenueLoading] = useState(false)
  const [revenueError, setRevenueError] = useState(null)

  useEffect(() => {
    
    const initializeUser = async () => {
      const storedUser = localStorage.getItem('user')
      let userPhone = null
      
      
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser)
          userPhone = userData.phone
          
          
          if (userData.role && (userData.phone || userData.role === 'sub_admin')) {
            setCurrentUser(userData)
            setUserRole(userData.role)
            
            
            if (userData.role === 'sub_admin' && userData.temple) {
              setUserTemple(userData.temple)
            }
            return
          }
        } catch (e) {
        }
      }
      
      
      if (!userPhone) {
        
        
        userPhone = prompt('Enter your phone number for role detection:') || '8652095788'
      }
      
      
      const userData = await RoleManager.getUserRole(userPhone)
      
      if (userData) {
        setCurrentUser(userData)
        setUserRole(userData.role)
        setUserTemple(userData.temple)
      } else {
        
        setUserRole('user')
      }
    }
    
    initializeUser()
  }, [])

  
  const fetchEvents = async () => {
    try {
      const cached = cookieCache.get('events')
      let data
      if (cached) {
        data = cached
      } else {
        const res = await fetch('http://127.0.0.1:8000/api/events/')
        if (!res.ok) throw new Error('Failed to fetch events')
        data = await res.json()
        cookieCache.set('events', data, 120) // cache for 2 minutes
      }
      
      
      const eventsArray = Array.isArray(data) ? data : data.value || [];
      
      
      if (userTemple) {
        const filteredEvents = eventsArray.filter(event => {
          const templeId = typeof event.temple === 'object' ? event.temple?.id : event.temple;
          return templeId == userTemple.id || event.temple_id == userTemple.id; 
        })
      }
      
  setEvents(eventsArray)
      return eventsArray
    } catch (err) {
      return []
    }
  }

  
  const getAge = (dob) => {
    if (!dob) return null
    const d = new Date(dob)
    if (isNaN(d.getTime())) return null
    const diff = Date.now() - d.getTime()
    const ageDt = new Date(diff)
    return Math.abs(ageDt.getUTCFullYear() - 1970)
  }

  
  const fetchPriestsForEvents = async (eventsList) => {
    try {
      const phones = Array.from(new Set(eventsList.map(e => e.creator_phone || (e.raw && e.raw.creator_phone)).filter(Boolean)))
      if (phones.length === 0) return
      const newMap = { ...priestsMap }
      await Promise.all(phones.map(async (phone) => {
        if (newMap[phone]) return
        try {
          const cached = cookieCache.get('priest_' + phone)
          let data
          if (cached) {
            data = cached
          } else {
            const res = await fetch(`http://127.0.0.1:8000/api/auth/priest/?phone=${phone}`)
            if (!res.ok) return
            data = await res.json()
            cookieCache.set('priest_' + phone, data, 300)
          }
          newMap[phone] = data
        } catch (err) {
        }
      }))
      setPriestsMap(newMap)
    } catch (err) {
    }
  }
    
  
  useEffect(() => {
    if (userTemple) {
      fetchEvents();
    }
  }, [userTemple]);

  
  useEffect(() => {
    if (events && events.length > 0) {
      fetchPriestsForEvents(events)
    }
  }, [events])
  
  useEffect(() => {
    
    
    const fetchUserBookings = async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/api/payments/')
        if (!res.ok) throw new Error('Failed to fetch bookings')
        const data = await res.json()
        
        
        const allBookings = data.payments || []
        
        
        const userBookings = allBookings.filter(booking => booking.customer_phone === '9653158177')
        setUserBookings(userBookings)
      } catch (err) {
      }
    }

    const fetchTemples = async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/api/temples/')
        if (!res.ok) throw new Error('Failed to fetch temples')
        const data = await res.json()
        setTemples(data)
      } catch (err) {
        setTemples([]) 
      }
    }
    
    fetchEvents()
    fetchUserBookings()
    fetchTemples()
  }, [])

  
  useEffect(() => {
    const loadRevenues = async () => {
      if (userRole !== 'super_admin') return
      setRevenueLoading(true)
      setRevenueError(null)
      try {
        const res = await fetch('http://127.0.0.1:8000/api/payments/temple-revenues/')
        if (!res.ok) throw new Error('Failed to fetch revenues')
        const data = await res.json()
        if (data.temples) {
          const map = {}
            data.temples.forEach(t => { map[t.id] = t.total_revenue })
          setRevenues(map)
        } else {
          throw new Error('Unexpected revenue response')
        }
      } catch (e) {
        setRevenueError(e.message)
      } finally {
        setRevenueLoading(false)
      }
    }
    loadRevenues()
    
    let interval
    if (userRole === 'super_admin') {
      interval = setInterval(() => {
        const hasAny = Object.values(revenues).some(v => v > 0)
        if (!hasAny) {
          loadRevenues()
        } else if (interval) {
          clearInterval(interval)
        }
      }, 5000)
    }
    return () => interval && clearInterval(interval)
  }, [userRole])

  
  const getFilteredTemples = () => {
    let templesToShow = temples

    
    if (userRole === 'sub_admin' && userTemple) {
      templesToShow = temples.filter(temple => temple.id === userTemple.id)
    }
    
    
    return templesToShow.filter(temple =>
      temple.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      temple.address.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }

  const filteredTemples = getFilteredTemples()

  
  const isTempleBooked = (templeName) => {
    
    const isBooked = userBookings.some(booking => {
      
      return booking.selected_puja === templeName.toLowerCase().replace(/\s+/g, '_') ||
             booking.selected_puja === templeName.toLowerCase()
    })
    
    return isBooked
  }

  
  const isEventBooked = (eventTitle) => {
    const isBooked = userBookings.some(booking => {
      
      return booking.selected_puja === eventTitle.toLowerCase() ||
             booking.selected_puja === eventTitle
    })
    
    return isBooked
  }

  const handleEventAction = (event) => {
    
    if (!RoleManager.canBookEvents(userRole)) {
      alert(RoleManager.getAccessDeniedMessage(userRole, 'book'))
      return
    }

    if (isEventBooked(event.title)) {
      
      onNavigateToBooking()
    } else {
      
      onBookingSelect(event)
    }
  }

  const handleDeleteEvent = async (eventId, eventTitle) => {
    if (!confirm(`Are you sure you want to delete the event "${eventTitle}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/events/${eventId}/delete/`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_phone: '9653158177' 
        })
      })

      const data = await response.json()

      if (data.success) {
        
        setEvents(events.filter(event => event.id !== eventId))
        alert('Event deleted successfully!')
      } else {
        alert(`Failed to delete event: ${data.error}`)
      }
    } catch (error) {
      alert('Failed to delete event. Please try again.')
    }
  }

  const isEventCreatedByUser = (event) => {
    return event.creator_phone === '9653158177'
  }

  const handleTempleAction = (temple) => {
    if (userRole === 'super_admin' && onPanditDetails) {
      onPanditDetails(temple)
      return
    }

    if (!RoleManager.canBookEvents(userRole)) {
      alert(RoleManager.getAccessDeniedMessage(userRole, 'book'))
      return
    }

    if (isTempleBooked(temple.name)) {
      onNavigateToBooking()
    } else {
      onBookingSelect(temple)
    }
  }

  return (
  <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto">
      <div className="flex-1 pb-24">
    <div className="bg-transparent px-4 pt-6 pb-2">
          <div className="relative">
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
      className="w-full pl-4 pr-12 py-3 bg-white border rounded-2xl text-base placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-emerald-500 transition-all"
      style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.03)', borderColor: '#E2E2E2', '--tw-ring-color': '#638973' }}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
          </div>
        </div>



        {}
        <div className="px-4 pt-2 space-y-4">
          {filteredTemples.map((temple) => {
            if (userRole === 'super_admin') {
              
      const amount = revenues[temple.id]
      const formatted = amount !== undefined ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (revenueLoading ? 'Loading...' : (revenueError ? '—' : '0.00'))
              return (
                <div
                  key={temple.id}
                  onClick={() => handleTempleAction(temple)}
                  className="flex items-center gap-4 bg-white border rounded-xl p-3 cursor-pointer hover:shadow-md active:scale-[0.99] transition-all"
                  style={{borderColor:'#E2E2E2'}}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTempleAction(temple) } }}
                >
                  <div className="w-20 h-16 rounded-md overflow-hidden bg-gray-100 flex-shrink-0">
                    <img
                      src={temple.image_url || '/api/placeholder/80/60'}
                      alt={temple.name}
                      className="w-full h-full object-cover"
                      onError={(e)=>{e.target.style.opacity='0.3'}}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[#222] leading-snug mb-1 truncate">{temple.name}</h3>
        <p className="text-xs text-[#222] font-medium">Total Revenue : <span className="font-semibold">{formatted} Rs</span></p>
                  </div>
                </div>
              )
            }
            
            return (
              <div
                key={temple.id}
                className="relative rounded-xl p-4 border overflow-hidden transition-shadow bg-white hover:shadow-md"
                style={{borderColor:'#E2E2E2', boxShadow:'0 1px 2px rgba(16,24,40,0.05)', backgroundColor:'#FFFFFF'}}
              >
                <img
                  src={temple.watermark || '/Mandir-1.jpg'}
                  alt=""
                  className="pointer-events-none select-none absolute right-0 bottom-0 h-full opacity-[0.04] object-cover"
                  aria-hidden="true"
                />
                <div className="flex gap-4 relative z-10">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                    <img
                      src={temple.image_url || '/api/placeholder/64/64'}
                      alt={temple.name}
                      className="w-full h-full object-cover"
                      onError={(e)=>{e.target.src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f97316'/%3E%3Cpath d='M50 20L20 35v30c0 16.67 11.52 29.85 25 33 13.48-3.15 25-16.33 25-33V35l-30-15z' fill='%23fff'/%3E%3C/svg%3E"}}
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-start">
                    <h3 className="font-semibold text-black text-base leading-snug tracking-tight mb-0.5">{temple.name}</h3>
                    <div className="flex flex-wrap items-center gap-x-4 text-xs text-gray-600">
                      {temple.online && <span className="flex items-center gap-1"><span className="text-gray-400">•</span> Online</span>}
                      {temple.offline && <span className="flex items-center gap-1"><span className="text-gray-400">•</span> Offline</span>}
                      {temple.distance && <span className="flex items-center gap-1"><span className="text-gray-400">•</span> {temple.distance}</span>}
                    </div>
                    {temple.timing && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mt-1">
                        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <span className="leading-none">{temple.timing}</span>
                      </div>
                    )}
                  </div>
                </div>
                {temple.address && (
                  <div className="flex items-start gap-2 text-sm text-gray-600 mt-2 relative z-10">
                    <svg className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    <span className="leading-tight pr-8 break-words" title={temple.address}>{temple.address}</span>
                  </div>
                )}
                {userRole !== 'sub_admin' && (
                  <div
                    onClick={() => handleTempleAction(temple)}
                    className="cursor-pointer absolute top-0 right-0 bg-[#638973] text-white text-xs font-medium px-4 py-1 rounded-tr-xl rounded-bl-xl shadow-sm hover:brightness-95 transition-all select-none"
                    style={{borderTopRightRadius:'0.75rem', borderBottomLeftRadius:'0.75rem'}}
                  >Open</div>
                )}
              </div>
            )
          })}
        </div>

        {}
        {userTemple && (
          <div className="px-4 pt-6">
            <h2 className="text-xl font-bold text-[#22223B] mb-3 tracking-tight">
              Temple Events 
              {userRole === 'sub_admin' && (
                <button 
                  onClick={fetchEvents} 
                  className="ml-2 text-sm font-normal text-blue-600 hover:underline"
                >
                  Refresh
                </button>
              )}
            </h2>
            
            {}
            
            <div className="space-y-4">
              {}
              {events.filter(event => {
                
                const templeId = typeof event.temple === 'object' ? event.temple?.id : event.temple;
                const matches = 
                  templeId == userTemple.id || 
                  event.temple_id == userTemple.id || 
                  event.temple == userTemple.name;
                return matches;
              }).map((event) => (
                <div key={event.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
                  <div className="flex gap-4 items-center">
                    <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-gradient-to-br from-[#B2D8F7] to-[#E0E7FF] flex items-center justify-center">
                      {}
                      {(() => {
                        const phone = event.creator_phone || (event.raw && event.raw.creator_phone)
                        const priest = phone ? priestsMap[phone] : null
                        const imgSrc = priest?.photo || priest?.image_url || event.image_url
                        if (imgSrc) {
                          return <img src={imgSrc} alt={event.title} className="w-full h-full object-cover" />
                        }
                        return (
                          <svg className="w-8 h-8 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z"/>
                          </svg>
                        )
                      })()}
                      {}
                      {(() => {
                        const phone = event.creator_phone || (event.raw && event.raw.creator_phone)
                        const priest = phone ? priestsMap[phone] : null
                        if (priest && !priest.photo && !priest.image_url) {
                          return <div className="absolute top-1 right-1 bg-red-100 text-red-700 text-[10px] px-1 py-0.5 rounded-full">No Photo</div>
                        }
                        return null
                      })()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold text-[#22223B] text-base leading-tight">{event.title}</h3>
                          {(() => {
                            const phone = event.creator_phone || (event.raw && event.raw.creator_phone)
                            const priest = phone ? priestsMap[phone] : null
                            if (priest) {
                              const age = priest.dob ? getAge(priest.dob) : null
                              return (
                                <div className="text-sm text-gray-600 mt-1">
                                  <span className="mr-2">{priest.name}{age ? ` | ${age} yrs` : ''}</span>
                                  <span className="mr-2">• {priest.language || '—'}</span>
                                  <span>• {priest.years_experience ?? '—'} yrs exp</span>
                                </div>
                              )
                            }
                            return null
                          })()}
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-lg font-medium ${
                          event.date && new Date(event.date) > new Date() 
                            ? 'bg-green-100 text-green-800'
                            : event.date 
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-blue-100 text-blue-800'
                        }`}>
                          {event.date ? (new Date(event.date) > new Date() ? 'Upcoming' : 'Completed') : 'Scheduled'}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span>{event.date} • {event.time}</span>
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="leading-tight">{event.address || event.location || 'No location'}</span>
                      </div>
                      
                      {event.price && (
                        <div className="flex items-center gap-2 text-sm text-[#FF7A00] font-semibold mt-1">
                          <span>₹{event.price}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {events.filter(event => {
                const templeId = typeof event.temple === 'object' ? event.temple?.id : event.temple;
                return templeId == userTemple.id || 
                       event.temple_id == userTemple.id || 
                       event.temple == userTemple.name;
              }).length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p>No events found for your temple</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

     
      
      

      {}
      <div className="fixed bottom-0 left-1/2 transform -translate-x-1/2 w-full max-w-md bg-white border-t border-[#F2F2F2] shadow-lg z-50">
        <div className="flex justify-around items-center px-4 py-3">
          {}
          <button className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <img 
              src="/navbar/temple_6253597 1.png" 
              alt="Mandir" 
              className="w-7 h-7"
              style={{ filter: 'brightness(0) saturate(100%) invert(60%) sepia(15%) saturate(1135%) hue-rotate(81deg) brightness(91%) contrast(88%)' }}
            />
            <span className="text-xs font-semibold tracking-wide" style={{ color: '#638973' }}>Mandir</span>
          </button>
          
          {}
          <button onClick={onNavigateToBooking} className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <div className="relative">
              <img 
                src="/navbar/mybooking.png" 
                alt="My Bookings" 
                className="w-7 h-7 group-hover:brightness-0 group-hover:sepia group-hover:saturate-[5] group-hover:hue-rotate-[120deg] transition-all duration-200"
              />
              {}
              {}
            </div>
          </button>
          
          {}
          <button 
            onClick={onCalendar}
            className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group"
          >
            <img 
              src="/navbar/calendar_684806 1.png" 
              alt="Calendar" 
              className="w-7 h-7 group-hover:brightness-0 group-hover:sepia group-hover:saturate-[5] group-hover:hue-rotate-[120deg] transition-all duration-200"
            />
          </button>
          
          {}
          <button 
            onClick={onProfile}
            className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group"
          >
            <svg className="w-7 h-7 text-gray-600 group-hover:text-[#00B383] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

export default TempleList
