import { useState, useEffect } from 'react'


function Calendar({ onBack, onNavigateToBooking, onProfile }) {
  const [showAddModal, setShowAddModal] = useState(false)
  
  const TODAY = new Date()
  const FIXED_YEAR = 2025
  const initialMonth = TODAY.getFullYear() === FIXED_YEAR ? TODAY.getMonth() : 0
  const [currentMonth, setCurrentMonth] = useState(initialMonth)
  const [currentYear, setCurrentYear] = useState(FIXED_YEAR)
  const [userRole, setUserRole] = useState('user')
  const [userTemple, setUserTemple] = useState(null)
  
  
  const [templeForm, setTempleForm] = useState({
    name: '',
    location: '',
    address: '',
    timing: '',
    poojariDob: '',
    poojariYearsExperience: '',
    poojariName: '',
    poojariPhone: '',
    poojariPhoto: null,
    poojariPhotoUrl: '',
    templeImage: null,
    templeImageUrl: ''
  })
  
  
  const [eventForm, setEventForm] = useState({
    name: '',
    note: '',
    address: '',
    date: '',
    time: '',
    price: '',
    image: null,
    imageUrl: ''
  })

  useEffect(() => {
    
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser)
        setUserRole(userData.role || 'user')
        setUserTemple(userData.temple || null)
      } catch (e) {
      }
    }
  }, [])

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  const [events, setEvents] = useState([])
  const [selectedDay, setSelectedDay] = useState(null) 


  const parseEventDate = (raw) => {
    if (!raw) return null
    
    let candidate = String(raw).trim()
    
    const isoMatch = candidate.match(/\d{4}-\d{2}-\d{2}/)
    if (isoMatch) {
      const d = new Date(isoMatch[0])
      return isNaN(d.getTime()) ? null : d
    }
    
    const dmy = candidate.match(/^(\d{1,2})[\/](\d{1,2})[\/](\d{2,4})$/)
    if (dmy) {
      const [ , dd, mm, yyyy] = dmy
      const d = new Date(`${yyyy.length===2? '20'+yyyy: yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`)
      return isNaN(d.getTime()) ? null : d
    }
    
    if (/^\d{1,2}$/.test(candidate)) {
      return new Date(currentYear, currentMonth, Number(candidate))
    }
    
    const textual = candidate.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*(\d{2,4})?/i)
      || candidate.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s*(\d{2,4})?/i)
    if (textual) {
      const parts = textual.slice(1).filter(Boolean)
      const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
      let day, mon, year
      if (monthNames.includes(parts[0].slice(0,3))) { 
        mon = monthNames.indexOf(parts[0].slice(0,3))
        day = Number(parts[1])
        year = parts[2] ? Number(parts[2].length===2? '20'+parts[2]: parts[2]) : currentYear
      } else {
        day = Number(parts[0])
        mon = monthNames.indexOf(parts[1].slice(0,3))
        year = parts[2] ? Number(parts[2].length===2? '20'+parts[2]: parts[2]) : currentYear
      }
      const d = new Date(year, mon, day)
      return isNaN(d.getTime()) ? null : d
    }
    return null
  }

  const formatDisplayDate = (d) => {
    if (!d) return ''
    const day = d.getDate()
    const monthShort = d.toLocaleString('en-US', { month: 'short' })
    const yearShort = String(d.getFullYear()).slice(-2)
    return `${day} ${monthShort} ${yearShort}`
  }

  const normalizeTimeRange = (timeStr) => {
    if (!timeStr) return ''
    
    if (/to/i.test(timeStr)) return timeStr
    return timeStr
      .replace(/AM/gi,'am')
      .replace(/PM/gi,'pm')
  }


  
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/api/events/')
        if (!res.ok) throw new Error('Failed to fetch events')
        const data = await res.json()
        const mapped = (Array.isArray(data) ? data : []).map((e) => {
          const primaryDateSource = e.date || e.duration || e.raw_date || e.created_at
            || e.updated_at 
          const parsed = parseEventDate(primaryDateSource)
          const timeRange = normalizeTimeRange(e.time || e.time_range || '')
          return {
            id: e.id,
            isoDate: parsed ? parsed.toISOString().split('T')[0] : null,
            date: parsed ? parsed.getDate() : null,
            time: timeRange,
            title: e.title,
            location: e.address || e.location || 'Temple',
            image_url: e.image_url,
            price: e.price,
            raw: e,
            displayDate: formatDisplayDate(parsed)
          }
        })
        setEvents(mapped)
      } catch (err) {
        setEvents([])
      }
    }
    fetchEvents()
  }, [currentMonth, currentYear])


  const generateCalendarDays = () => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1)
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0)
    const firstDayWeekday = firstDayOfMonth.getDay()
    const daysInMonth = lastDayOfMonth.getDate()
    
    const days = []
    
    
    const prevMonth = new Date(currentYear, currentMonth, 0)
    const prevMonthDays = prevMonth.getDate()
    const startDay = firstDayWeekday === 0 ? 6 : firstDayWeekday - 1
    
    for (let i = startDay - 1; i >= 0; i--) {
      days.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        isToday: false
      })
    }
    
    
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = day === 2 
      days.push({
        day,
        isCurrentMonth: true,
        isToday,
  hasEvent: events.some(event => event.date === day),
  isSelected: selectedDay === day
      })
    }
    
    
    const remainingDays = 42 - days.length
    for (let day = 1; day <= remainingDays; day++) {
      days.push({
        day,
        isCurrentMonth: false,
        isToday: false
      })
    }
    
    return days
  }

  const handlePrevMonth = () => {
    if (currentYear !== FIXED_YEAR) return
    if (currentMonth === 0) return 
    setCurrentMonth(currentMonth - 1)
  }

  const handleNextMonth = () => {
    if (currentYear !== FIXED_YEAR) return
    if (currentMonth === 11) return 
    setCurrentMonth(currentMonth + 1)
  setSelectedDay(null)
  }

  const handleAddEvent = async () => {
    try {
      
      if (userRole === 'sub_admin' && !userTemple) {
        alert('You are not assigned to any temple. Please contact the super admin.')
        return
      }

      const payload = {
        title: eventForm.name,
        note: eventForm.note,
  address: eventForm.address,
  
  duration: eventForm.date || eventForm.duration || null,
        time: eventForm.time,
  
  price: eventForm.price ? Number(eventForm.price) : 0,
        image_url: eventForm.imageUrl || null,
      }

      
      if (userRole === 'sub_admin' && userTemple) {
  
  payload.temple = userTemple.id
      }

      const res = await fetch('http://127.0.0.1:8000/api/events/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error('Failed to create event: ' + text)
      }
      const created = await res.json()
      const mapped = {
        id: created.id,
        
        date: new Date(created.duration || created.date).getDate(),
        time: created.time,
        title: created.title,
        location: created.address,
        image_url: created.image_url,
        price: created.price,
        raw: created,
        
        temple: created.temple || created.temple_id || (userTemple ? { id: userTemple.id } : null)
      }
      setEvents((prev) => [mapped, ...prev])
      setShowAddModal(false)
      setEventForm({ name: '', note: '', address: '', date: '', time: '', price: '', image: null, imageUrl: '' })
    } catch (err) {
      alert('Failed to add event')
    }
  }

  const handleAddTemple = async () => {
    try {
      
      const storedUser = localStorage.getItem('user')
      const userData = JSON.parse(storedUser)
      const superAdminPhone = userData.phone

      
      const templePayload = {
        name: templeForm.name,
        image_url: templeForm.templeImageUrl || '',
        online: true,
        offline: true,
        distance: '',
        timing: templeForm.timing,
        address: templeForm.address,
        super_admin_phone: superAdminPhone
      }

      const templeRes = await fetch('http://127.0.0.1:8000/api/auth/create-temple/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templePayload),
      })

      if (!templeRes.ok) throw new Error('Failed to create temple')
      const createdTemple = await templeRes.json()

      
      const subAdminPayload = {
        phone: templeForm.poojariPhone,
        name: templeForm.poojariName,
        email: '',
        temple_id: createdTemple.temple.id,
        super_admin_phone: superAdminPhone,
        dob: templeForm.poojariDob,
        years_experience: templeForm.poojariYearsExperience
      }

      const subAdminRes = await fetch('http://127.0.0.1:8000/api/auth/create-sub-admin/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subAdminPayload),
      })

      if (!subAdminRes.ok) throw new Error('Failed to create poojari account')

      alert('Temple and Poojari account created successfully!')
      setShowAddModal(false)
      setTempleForm({
        name: '',
        location: '',
        address: '',
        timing: '',
        poojariDob: '',
        poojariYearsExperience: '',
        poojariName: '',
        poojariPhone: '',
        poojariPhoto: null,
        poojariPhotoUrl: '',
        templeImage: null,
        templeImageUrl: ''
      })
    } catch (err) {
      alert('Failed to create temple: ' + err.message)
    }
  }

  const calendarDays = generateCalendarDays()
  const displayedEvents = selectedDay ? events.filter(e => e.date === selectedDay) : events
  const selectedDateLabel = selectedDay ? new Date(currentYear, currentMonth, selectedDay).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric'}) : null

  const handleDayClick = (dayObj) => {
    if (!dayObj.isCurrentMonth) return
    setSelectedDay(prev => prev === dayObj.day ? null : dayObj.day)
  }

  return (
    <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto relative">
      <div className="flex-1">
        {}
        <div className="bg-white p-4">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-1">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex-1">
              <h1 className="text-lg font-semibold text-gray-900">Calendar</h1>
            </div>
          </div>
        </div>

        {}
        <div className="p-4">
          {}
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={handlePrevMonth}
              disabled={currentMonth === 0}
              className={`p-2 rounded-lg border border-gray-200 ${currentMonth === 0 ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-100'}`}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="text-center">
              <div className="text-xl font-semibold text-gray-900">{months[currentMonth]}</div>
              <div className="text-sm text-gray-400">{currentYear}</div>
            </div>
            <button
              onClick={handleNextMonth}
              disabled={currentMonth === 11}
              className={`p-2 rounded-lg border border-gray-200 ${currentMonth === 11 ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-100'}`}
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {}
          <div className="grid grid-cols-7 gap-1 mb-3">
            {daysOfWeek.map((day) => (
              <div key={day} className="text-center text-sm font-medium text-gray-500 py-2">
                {day}
              </div>
            ))}
          </div>

          {}
          <div className="grid grid-cols-7 gap-1 mb-6">
            {calendarDays.map((dayObj, index) => {
              const clickable = dayObj.isCurrentMonth
              return (
                <div
                  key={index}
                  onClick={() => clickable && handleDayClick(dayObj)}
                  className={`relative h-12 flex items-center justify-center text-sm font-medium select-none
                    ${dayObj.isCurrentMonth ? 'text-gray-900 cursor-pointer' : 'text-gray-300'}
                    ${dayObj.isToday ? 'bg-[#638973] text-white rounded-2xl w-10 h-8 mx-auto' : 'rounded-lg'}
                    ${!dayObj.isToday && dayObj.isSelected ? 'ring-2 ring-[#638973] bg-[#E6F2EC]' : ''}
                    ${dayObj.hasEvent && !dayObj.isToday && !dayObj.isSelected ? 'bg-gray-50' : ''}
                    ${clickable && !dayObj.isToday ? 'hover:bg-gray-100' : ''}
                  `}
                >
                  {dayObj.day}
                  {dayObj.hasEvent && !dayObj.isToday && (
                    <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 bg-[#638973] rounded-full"></div>
                  )}
                </div>
              )
            })}
          </div>

          {}
          <div className="space-y-4 mb-20">
            {selectedDateLabel && (
              <div className="flex items-center justify-between pb-1">
                <h3 className="text-md font-semibold text-gray-900">Events on {selectedDateLabel}</h3>
                <button
                  onClick={() => setSelectedDay(null)}
                  className="text-xs text-[#638973] px-2 py-1 rounded hover:bg-[#E6F2EC]"
                >Clear</button>
              </div>
            )}
            {displayedEvents.filter(e => e.date).length === 0 && (
              <div className="text-center text-sm text-[#CED3DE] py-4">{selectedDay ? 'No events for this day.' : 'No events scheduled for this month.'}</div>
            )}
            {displayedEvents.filter(e => e.date).map((event) => (
              <div key={event.id} className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 bg-[#638973] rounded-full mt-1.5 flex-shrink-0"></div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold mb-2" style={{color:'#222B45'}}>
                      {event.displayDate || '—'} {event.time && `| ${event.time}`}
                    </div>
                    <h3 className="text-lg font-semibold mb-1" style={{color:'#222B45'}}>{event.title || 'Untitled Event'}</h3>
                    <p className="text-sm" style={{color:'#CED3DE'}}>{event.location}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {}
        {(userRole === 'super_admin' || userRole === 'sub_admin') && (
          <div className="fixed bottom-20 right-4 z-10">
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-[#638973] text-white p-4 rounded-xl flex items-center gap-2 shadow-lg hover:bg-[#5a7a68] transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span className="font-medium">{userRole === 'super_admin' ? 'Add Temple' : 'Add Event'}</span>
            </button>
          </div>
        )}
      </div>

      {}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-t-3xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            {}
            <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-4"></div>

            {userRole === 'super_admin' ? (
              <>
                {}
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Add New Temple</h2>
                
                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Temple Name</label>
                  <input
                    type="text"
                    placeholder="Enter temple name"
                    value={templeForm.name}
                    onChange={(e) => setTempleForm({ ...templeForm, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Address</label>
                  <textarea
                    placeholder="Enter temple address"
                    value={templeForm.address}
                    onChange={(e) => setTempleForm({ ...templeForm, address: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                    rows="2"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Temple Timing</label>
                  <input
                    type="text"
                    placeholder="e.g. 6:00 AM - 9:00 PM"
                    value={templeForm.timing}
                    onChange={(e) => setTempleForm({ ...templeForm, timing: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Poojari Name</label>
                  <input
                    type="text"
                    placeholder="Enter poojari's full name"
                    value={templeForm.poojariName}
                    onChange={(e) => setTempleForm({ ...templeForm, poojariName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Poojari Phone Number</label>
                  <input
                    type="tel"
                    placeholder="Enter 10-digit phone number"
                    value={templeForm.poojariPhone}
                    onChange={(e) => setTempleForm({ ...templeForm, poojariPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Poojari Date of Birth</label>
                  <input
                    type="date"
                    value={templeForm.poojariDob}
                    onChange={(e) => setTempleForm({ ...templeForm, poojariDob: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Poojari Years of Experience</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Enter years of experience"
                    value={templeForm.poojariYearsExperience}
                    onChange={(e) => setTempleForm({ ...templeForm, poojariYearsExperience: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Temple Image URL</label>
                  <input
                    type="url"
                    placeholder="Enter image URL"
                    value={templeForm.templeImageUrl}
                    onChange={(e) => setTempleForm({ ...templeForm, templeImageUrl: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Poojari Photo URL</label>
                  <input
                    type="url"
                    placeholder="Enter poojari photo URL"
                    value={templeForm.poojariPhotoUrl}
                    onChange={(e) => setTempleForm({ ...templeForm, poojariPhotoUrl: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddTemple}
                    className="flex-1 px-4 py-3 bg-[#638973] text-white rounded-xl font-medium"
                  >
                    Create Temple
                  </button>
                </div>
              </>
            ) : (
              <>
                {}
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Add New Event</h2>
                
                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Event name</label>
                  <input
                    type="text"
                    placeholder="Enter your event name"
                    value={eventForm.name}
                    onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Note</label>
                  <textarea
                    placeholder="Type the note here..."
                    value={eventForm.note}
                    onChange={(e) => setEventForm({ ...eventForm, note: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                    rows="3"
                  />
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Address</label>
                  <input
                    type="text"
                    placeholder="Event location"
                    value={eventForm.address}
                    onChange={(e) => setEventForm({ ...eventForm, address: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>

                {}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-900 mb-2">Date</label>
                    <input
                      type="date"
                      value={eventForm.date}
                      onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-900 mb-2">Time</label>
                    <input
                      type="time"
                      value={eventForm.time}
                      onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                    />
                  </div>
                </div>

                {}
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Price (₹)</label>
                  <input
                    type="number"
                    placeholder="Enter price"
                    value={eventForm.price}
                    onChange={(e) => setEventForm({ ...eventForm, price: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#638973] focus:border-transparent"
                  />
                </div>


                {}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddEvent}
                    className="flex-1 px-4 py-3 bg-[#638973] text-white rounded-xl font-medium"
                  >
                    Add Event
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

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
          <button className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <img 
              src="/navbar/calendar_684806 1.png" 
              alt="Calendar" 
              className="w-7 h-7"
              style={{ filter: 'brightness(0) saturate(100%) invert(42%) sepia(27%) saturate(1268%) hue-rotate(120deg) brightness(95%) contrast(86%)' }}
            />
            <span className="text-xs text-[#638973] font-semibold tracking-wide">Calendar</span>
          </button>
          
          {}
          <button onClick={onProfile} className="flex flex-col items-center gap-1 hover:scale-105 transition-all duration-200 group">
            <svg className="w-7 h-7 text-gray-600 group-hover:text-[#638973] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

export default Calendar
