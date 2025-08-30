import { useState, useEffect } from 'react'

import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { signInAnonymously } from "firebase/auth"
import { auth, storage } from '../config/firebase'



function Calendar({ onBack, onNavigateToBooking, onProfile }) {
  const [showAddModal, setShowAddModal] = useState(false)
  const [currentMonth, setCurrentMonth] = useState(8) 
  const [currentYear, setCurrentYear] = useState(2021)
  const [userRole, setUserRole] = useState('user')
  const [userTemple, setUserTemple] = useState(null)
  
  
  const [templeForm, setTempleForm] = useState({
    name: '',
    location: '',
    address: '',
    timing: '',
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

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/api/events/')
        if (!res.ok) throw new Error('Failed to fetch events')
        const data = await res.json()
        
        const mapped = data.map((e) => ({
          id: e.id,
          date: new Date(e.date).getDate(),
          time: e.time,
          title: e.title,
          location: e.address,
          image_url: e.image_url,
          price: e.price,
          raw: e,
        }))
        setEvents(mapped)
      } catch (err) {
      }
    }
    fetchEvents()
  }, [])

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
        hasEvent: events.some(event => event.date === day)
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
    if (currentMonth === 0) {
      setCurrentMonth(11)
      setCurrentYear(currentYear - 1)
    } else {
      setCurrentMonth(currentMonth - 1)
    }
  }

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0)
      setCurrentYear(currentYear + 1)
    } else {
      setCurrentMonth(currentMonth + 1)
    }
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
        date: eventForm.date, 
        time: eventForm.time,
        price: eventForm.price ? Number(eventForm.price) : null,
        image_url: eventForm.imageUrl || null,
      }

      
      if (userRole === 'sub_admin' && userTemple) {
        payload.temple_id = userTemple.id
      }

      const res = await fetch('http://127.0.0.1:8000/api/events/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error('Failed to create event')
      const created = await res.json()
      const mapped = {
        id: created.id,
        date: new Date(created.date).getDate(),
        time: created.time,
        title: created.title,
        location: created.address,
        image_url: created.image_url,
        price: created.price,
        raw: created,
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
        super_admin_phone: superAdminPhone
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

  return (
    <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto relative">
      <div className="flex-1">
        {}
        <div className="bg-white p-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-1">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex-1">
              <h1 className="text-lg font-semibold text-gray-900">Calendar</h1>
              {userRole === 'sub_admin' && userTemple && (
                <p className="text-sm text-gray-500">Managing events for {userTemple.name}</p>
              )}
            </div>
          </div>
        </div>

        {}
        <div className="p-4">
          {}
          <div className="flex items-center justify-between mb-6">
            <button onClick={handlePrevMonth} className="p-2 hover:bg-gray-100 rounded-lg">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="text-center">
              <div className="text-xl font-semibold text-gray-900">{months[currentMonth]}</div>
              <div className="text-sm text-gray-400">{currentYear}</div>
            </div>
            <button onClick={handleNextMonth} className="p-2 hover:bg-gray-100 rounded-lg">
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
            {calendarDays.map((dayObj, index) => (
              <div
                key={index}
                className={`
                  relative h-12 flex items-center justify-center text-sm font-medium rounded-full
                  ${dayObj.isCurrentMonth ? 'text-gray-900' : 'text-gray-300'}
                  ${dayObj.isToday ? 'bg-[#638973] text-white' : 'hover:bg-gray-100'}
                  ${dayObj.hasEvent && !dayObj.isToday ? 'bg-gray-50' : ''}
                `}
              >
                {dayObj.day}
                {dayObj.hasEvent && !dayObj.isToday && (
                  <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 w-1.5 h-1.5 bg-[#638973] rounded-full"></div>
                )}
              </div>
            ))}
          </div>

          {}
          <div className="space-y-4 mb-20">
            {events.map((event) => (
              <div key={event.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 bg-[#638973] rounded-full mt-2 flex-shrink-0"></div>
                  <div className="flex-1">
                    <div className="text-sm text-[#638973] font-medium mb-2">
                      {event.date} Sep 25 | {event.time}
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{event.title}</h3>
                    <p className="text-sm text-gray-500">{event.location}</p>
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
              <span className="font-medium">Add Event</span>
            </button>
          </div>
        )}
      </div>

      {}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-end justify-center z-50">
          <div className="bg-white rounded-t-3xl w-full max-w-md p-6 space-y-4 max-h-[80vh] overflow-y-auto">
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
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">Event Image URL</label>
                  <input
                    type="url"
                    placeholder="Enter image URL"
                    value={eventForm.imageUrl}
                    onChange={(e) => setEventForm({ ...eventForm, imageUrl: e.target.value })}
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
