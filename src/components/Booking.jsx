import { useState, useEffect } from 'react'


const COLORS = {
  bg: '#FFFFFF',
  cardBorder: '#E2E2E2',
  primary: '#222B45',
  secondary: '#8F9BB3',
  secondaryAlt: '#CED3DE',
  accent: '#638973',
  accentMuted: '#EEF5F0',
  danger: '#FF3D71',
  chipBg: '#F1F3F5'
}

const TIME_SLOTS = ['9:00 am - 12:00 pm','12:00 pm - 3:00 pm','3:00 pm - 6:00 pm','6:00 pm - 9:00 pm']

const InputWrapper = ({ label, children }) => (
  <div className="mb-4">
    <div className="border rounded-xl bg-white px-4 pt-[10px] pb-2 transition-colors focus-within:border-[#638973]" style={{borderColor: COLORS.cardBorder}}>
      <label className="block text-xs font-medium mb-1" style={{color: COLORS.primary}}>{label}</label>
      {children}
    </div>
  </div>
)

function Booking({ onBack, selectedItem, onContinue }) {
  
  const todayISO = new Date().toISOString().split('T')[0]
  const [serviceMode, setServiceMode] = useState('mandir')
  const [selectedPuja, setSelectedPuja] = useState('')
  const [availablePujas, setAvailablePujas] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({ name: '', phoneNumber: '', email: '', date: '', time: '' })
  const [showTimePicker, setShowTimePicker] = useState(false)
  const [timePickerVisible, setTimePickerVisible] = useState(false)
  const [showPujaPicker, setShowPujaPicker] = useState(false)
  const [pujaPickerVisible, setPujaPickerVisible] = useState(false)

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user')
      if (stored) {
        const user = JSON.parse(stored)
        if (['super_admin','sub_admin'].includes(user.role)) {
          alert('Admins cannot create bookings.')
          onBack()
        }
      }
    } catch {}
  }, [])

  const fetchEvents = async () => {
    if (!selectedItem?.id) return
    setIsLoading(true)
    try {
      if (selectedItem.title) {
        
        setAvailablePujas([{ id: selectedItem.id, title: selectedItem.title, price: +selectedItem.price || 0, date: selectedItem.date, time: selectedItem.time, description: selectedItem.note }])
        return
      }
      const res = await fetch(`http://127.0.0.1:8000/api/events/temple/${selectedItem.id}/`)
      if (!res.ok) throw new Error('Failed to load events')
      const data = await res.json()
      const list = (Array.isArray(data)?data:[]).map(e => ({
        id: e.id,
        title: e.title,
        price: parseFloat(e.price) || 0,
        date: e.date,
        time: e.time,
        description: e.note || e.description || `${e.title} service at the temple`
      }))
  setAvailablePujas(list) 
    } catch (e) {
      setAvailablePujas([])
      setSelectedPuja('')
    } finally { setIsLoading(false) }
  }

  useEffect(()=>{ if (selectedItem) { fetchEvents(); if (selectedItem.online && !selectedItem.offline) setServiceMode('online') } }, [selectedItem])

  
  useEffect(() => {
    let lastSeen = localStorage.getItem('booking.reset-last') || '0'
    const handler = () => {
      try {
        const ts = parseInt(localStorage.getItem('booking.reset') || '0')
        if (ts && ts > parseInt(lastSeen)) {
          
          setSelectedPuja('')
          setAvailablePujas([])
          setIsLoading(false)
          lastSeen = String(ts)
          localStorage.setItem('booking.reset-last', String(ts))
          
          if (selectedItem) fetchEvents()
        }
      } catch (e) {}
    }
    window.addEventListener('focus', handler)
    return () => window.removeEventListener('focus', handler)
  }, [selectedItem])

  const selectedPujaDetails = availablePujas.find(p=>p.title===selectedPuja) || null

  const isValid = () => {
    if (availablePujas.length === 0) return false
    if (!selectedPuja) return false
    const phoneDigits = (formData.phoneNumber || '').replace(/\D/g,'')
    if (!formData.date) return false
    
    try {
      if (new Date(formData.date) < new Date(todayISO)) return false
    } catch {}
    const base = formData.name && phoneDigits.length === 10 && formData.time
    return serviceMode==='online' ? (base && formData.email) : base
  }

  const handleContinue = () => {
    if (!isValid()) return
    const payload = { serviceMode, selectedPuja, ...formData, item: selectedItem, pujaDetails: selectedPujaDetails }
    onContinue({ ...payload, selectedItem: selectedPujaDetails })
  }

  return (
  <div className="min-h-screen flex flex-col max-w-md mx-auto" style={{background: COLORS.bg}}>
      <div className="p-4 flex items-center gap-3">
        <button onClick={onBack} className="p-1 rounded hover:bg-gray-100">
          <svg className="w-6 h-6" strokeWidth="2" stroke="currentColor" fill="none" viewBox="0 0 24 24" style={{color: COLORS.primary}}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
        </button>
        <h1 className="text-lg font-semibold" style={{color: COLORS.primary}}>Booking</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-32">
        <div className="mb-5">
          <h3 className="text-sm font-medium mb-3" style={{color: COLORS.primary}}>Service Mode</h3>
          <div className="rounded-2xl p-1 flex gap-2 bg-white border" style={{borderColor: COLORS.cardBorder}} role="tablist" aria-label="Service Mode">
            <button role="tab" aria-selected={serviceMode==='mandir'} onClick={()=>setServiceMode('mandir')} className={`flex-1 h-11 rounded-xl text-sm font-medium tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-0 focus:ring-[#638973] ${serviceMode==='mandir' ? 'shadow-sm' : ''}`} style={serviceMode==='mandir'? {background: COLORS.accent, color:'#FFFFFF'} : {background:'#FFFFFF', color: COLORS.accent}}>Mandir</button>
            <button role="tab" aria-selected={serviceMode==='online'} onClick={()=>setServiceMode('online')} className={`flex-1 h-11 rounded-xl text-sm font-medium tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-0 focus:ring-[#638973] ${serviceMode==='online' ? 'shadow-sm' : ''}`} style={serviceMode==='online'? {background: COLORS.accent, color:'#FFFFFF'} : {background:'#FFFFFF', color: COLORS.accent}}>Online</button>
          </div>
        </div>

        <div className="rounded-xl mb-6 p-4 bg-white border flex gap-4" style={{borderColor: COLORS.cardBorder}}>
          <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
            {selectedItem?.image_url || selectedItem?.image ? (
              <img src={selectedItem.image_url || selectedItem.image} alt={selectedItem.name || selectedItem.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-200 to-orange-300">
                <svg className="w-7 h-7 text-orange-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2 2 7v10c0 5.55 3.84 9.95 9 11 5.16-1.05 9-5.45 9-11V7L12 2Z"/></svg>
              </div>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-start gap-2 mb-2">
              <svg className="w-4 h-4 flex-shrink-0" strokeWidth="2" stroke="currentColor" fill="none" viewBox="0 0 24 24" style={{color: COLORS.secondary}}><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657 13.414 20.9a2 2 0 0 1-2.828 0L6.343 16.657a8 8 0 1 1 11.314 0Z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/></svg>
              <span className="text-sm font-medium leading-snug" style={{color: COLORS.primary}}>{selectedItem?.address || 'Between Bldg. No.1 & 2, Varma Nagar, Andheri East'}</span>
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" strokeWidth="2" stroke="currentColor" fill="none" viewBox="0 0 24 24" style={{color: COLORS.secondary}}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/></svg>
              <span className="text-sm" style={{color: COLORS.secondaryAlt}}>{selectedItem?.timing || 'Open at 8:00 am'}</span>
            </div>
          </div>
        </div>

        <div className="mb-4">
          {!isLoading && !availablePujas.length && (
            <div className="rounded-xl border bg-white px-4 py-3 text-sm flex items-start gap-2" style={{borderColor: COLORS.cardBorder, color: COLORS.secondary}}>
              <svg className="w-5 h-5 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2Z"/></svg>
              <span>No events added for {selectedItem?.name || 'this temple'} yet</span>
            </div>
          )}
          {isLoading && (
            <div className="rounded-xl border bg-white px-4 py-3 text-sm" style={{borderColor: COLORS.cardBorder, color: COLORS.secondary}}>Loading events...</div>
          )}
          {!isLoading && availablePujas.length > 0 && !selectedPuja && (
            <div className="border rounded-xl bg-white px-4 pt-[10px] pb-2 cursor-pointer flex items-center justify-between" style={{borderColor: COLORS.cardBorder}} onClick={()=>{ setShowPujaPicker(true); setTimeout(()=>setPujaPickerVisible(true),10) }} role="button" aria-haspopup="dialog" aria-expanded={showPujaPicker}>
              <div>
                <label className="block text-xs font-medium mb-1" style={{color: COLORS.primary}}>Puja</label>
                <div className={`text-sm ${selectedPuja? 'text-gray-900':'text-gray-400'}`}>{selectedPuja || 'Select puja'}</div>
              </div>
              <svg className={`w-5 h-5 transition-transform ${showPujaPicker ? 'rotate-180':''}`} strokeWidth="2" stroke="currentColor" fill="none" viewBox="0 0 24 24" style={{color: COLORS.secondary}}><path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6"/></svg>
            </div>
          )}
        </div>

        {selectedPuja && (
          <>
            {selectedPujaDetails && (
              <div className="rounded-xl border mb-6 p-4 bg-white" style={{borderColor: COLORS.cardBorder}}>
                <h3 className="text-sm font-semibold mb-2" style={{color: COLORS.primary}}>{selectedPujaDetails.title}</h3>
                <div className="flex flex-wrap gap-2 mb-2">
                  <span className="text-xs px-2 py-1 rounded-md font-medium inline-flex items-center" style={{background: COLORS.chipBg, color: COLORS.primary}}>
                    <span className="mr-1">₹</span>{selectedPujaDetails.price || '1000 - 1500'}
                  </span>
                  <span className="text-xs px-2 py-1 rounded-md font-medium inline-flex items-center" style={{background: COLORS.chipBg, color: COLORS.primary}}>
                    <svg className="w-3.5 h-3.5 mr-1 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3h8v4m-8 0h8M8 7v6l4 4 4-4V7H8z" /></svg>
                    1 to 2 hours
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{color: COLORS.secondaryAlt}}>{selectedPujaDetails.description || 'Ritual performed to honor the Tirthankaras as newborns'}</p>
              </div>
            )}
            <InputWrapper label="Date">
              <>
                <input type="date" min={todayISO} value={formData.date} onChange={e=>setFormData({...formData,date:e.target.value})} className="w-full bg-transparent text-sm placeholder-gray-400 focus:outline-none" style={{caretColor: COLORS.accent}} />
                {formData.date && (new Date(formData.date) < new Date(todayISO)) && (
                  <p className="mt-1 text-[11px] text-red-500">Past dates are not allowed.</p>
                )}
              </>
            </InputWrapper>
            <div className="mb-4 relative">
              <div className="border rounded-xl bg-white px-4 pt-[10px] pb-2 cursor-pointer" style={{borderColor: COLORS.cardBorder}} onClick={() => { setShowTimePicker(true); setTimeout(()=>setTimePickerVisible(true), 10) }} role="button" aria-haspopup="dialog" aria-expanded={showTimePicker}>
                <label className="block text-xs font-medium mb-1" style={{color: COLORS.primary}}>Time</label>
                <div className={`text-sm ${formData.time? 'text-gray-900':'text-gray-400'}`}>{formData.time || 'Select time slot'}</div>
              </div>
            </div>
            {}
            <InputWrapper label="Name">
              <input type="text" value={formData.name} onChange={e=>setFormData({...formData,name:e.target.value})} placeholder="Enter your name" className="w-full bg-transparent text-sm placeholder-gray-400 focus:outline-none" style={{caretColor: COLORS.accent}} />
            </InputWrapper>
            {serviceMode==='online' && (
              <InputWrapper label="Email">
                <input type="email" value={formData.email} onChange={e=>setFormData({...formData,email:e.target.value})} placeholder="Enter your email" className="w-full bg-transparent text-sm placeholder-gray-400 focus:outline-none" style={{caretColor: COLORS.accent}} />
              </InputWrapper>
            )}
            <InputWrapper label="Phone Number">
              <>
                <input type="tel" inputMode="numeric" maxLength={10} value={formData.phoneNumber} onChange={e=>{ const digits = e.target.value.replace(/\D/g,'').slice(0,10); setFormData({...formData,phoneNumber:digits}) }} placeholder="Enter 10-digit phone number" className="w-full bg-transparent text-sm placeholder-gray-400 focus:outline-none tracking-wider" style={{caretColor: COLORS.accent}} />
                {formData.phoneNumber && formData.phoneNumber.replace(/\D/g,'').length < 10 && (<p className="mt-1 text-[11px] text-red-500">Phone number must be 10 digits.</p>)}
              </>
            </InputWrapper>
          </>
        )}

        {showTimePicker && (
          <div className="fixed inset-0 z-50">
            <div className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${timePickerVisible ? 'opacity-100' : 'opacity-0'}`} onClick={()=>{ setTimePickerVisible(false); setTimeout(()=>setShowTimePicker(false),300)}}></div>
            <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white rounded-t-3xl p-5 pb-8 shadow-xl transition-transform duration-300 ${timePickerVisible ? 'translate-y-0' : 'translate-y-full'}`} style={{willChange:'transform'}}>
              <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-5" />
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold" style={{color: COLORS.primary}}>Select Time</h3>
                <button onClick={()=>{ setTimePickerVisible(false); setTimeout(()=>setShowTimePicker(false),300)}} className="p-1 rounded hover:bg-gray-100" aria-label="Close time picker">
                  <svg className="w-5 h-5 text-gray-500" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {TIME_SLOTS.map(slot => {
                  const active = formData.time === slot
                  return (
                    <button type="button" key={slot} onClick={()=>{ setFormData({...formData,time:slot}); setTimePickerVisible(false); setTimeout(()=>setShowTimePicker(false),300) }} className={`text-xs sm:text-sm font-medium rounded-lg border px-3 py-3 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 ${active ? 'shadow-sm' : ''}`} style={{ borderColor: active ? COLORS.accent : COLORS.cardBorder, background: active ? COLORS.accentMuted : '#FFFFFF', color: COLORS.primary }}>{slot}</button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {showPujaPicker && (
          <div className="fixed inset-0 z-50">
            <div className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${pujaPickerVisible ? 'opacity-100' : 'opacity-0'}`} onClick={()=>{ setPujaPickerVisible(false); setTimeout(()=>setShowPujaPicker(false),300)}}></div>
            <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white rounded-t-3xl p-5 pb-8 shadow-xl transition-transform duration-300 ${pujaPickerVisible ? 'translate-y-0' : 'translate-y-full'}`} style={{willChange:'transform'}}>
              <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-5" />
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold" style={{color: COLORS.primary}}>Select Puja</h3>
                <button onClick={()=>{ setPujaPickerVisible(false); setTimeout(()=>setShowPujaPicker(false),300)}} className="p-1 rounded hover:bg-gray-100" aria-label="Close puja picker">
                  <svg className="w-5 h-5 text-gray-500" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {availablePujas.map(p => {
                  const active = selectedPuja === p.title
                  return (
                    <button key={p.id} onClick={()=>{ setSelectedPuja(p.title); setPujaPickerVisible(false); setTimeout(()=>setShowPujaPicker(false),300) }} className={`w-full text-left rounded-xl border p-4 transition-colors ${active ? 'shadow-sm' : ''}`} style={{borderColor: active? COLORS.accent: COLORS.cardBorder, background:'#FFFFFF'}}>
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-sm font-semibold" style={{color: COLORS.primary}}>{p.title}</span>
                        <div className="flex gap-2 flex-shrink-0 ml-2">
                          <span className="text-[11px] px-2 py-1 rounded-md font-medium" style={{background: COLORS.chipBg, color: COLORS.primary}}>₹ {p.price || '1000 - 1500'}</span>
                          <span className="text-[11px] px-2 py-1 rounded-md font-medium" style={{background: COLORS.chipBg, color: COLORS.primary}}>1 to 2 hours</span>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed" style={{color: COLORS.secondaryAlt}}>{p.description || 'Ritual performed to honor the Tirthankaras as newborns'}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md px-4 pb-6 pt-4" style={{background: `linear-gradient(180deg, rgba(247,249,252,0.85) 0%, ${COLORS.bg} 60%)`}}>
        <button onClick={handleContinue} disabled={!isValid() || isLoading} className={`w-full h-12 rounded-xl font-medium text-sm transition-colors ${isValid() && !isLoading ? 'text-white' : 'text-gray-500'}`} style={{background: isValid() && !isLoading ? COLORS.accent : '#E4E9F2'}}>
          {isValid() ? (isLoading ? 'Processing...' : 'Continue') : (availablePujas.length === 0 ? 'No Events Available' : 'Continue')}
        </button>
        {availablePujas.length === 0 && (<p className="mt-2 text-center text-[11px] text-gray-400">An event must be available to proceed to payment.</p>)}
        {availablePujas.length > 0 && !selectedPuja && (<p className="mt-2 text-center text-[11px] text-gray-400">Select a puja to continue.</p>)}
      </div>
    </div>
  )
}

export default Booking
