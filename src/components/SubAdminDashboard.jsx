import React, { useState, useEffect } from 'react';

const SubAdminDashboard = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [templeInfo, setTempleInfo] = useState(null);
  const [showStreamModal, setShowStreamModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [youtubeUrlInput, setYoutubeUrlInput] = useState('');
  const [filter, setFilter] = useState('all'); 

  useEffect(() => {
    fetchSubAdminBookings();
  }, []);

  const fetchSubAdminBookings = async () => {
    try {
      setLoading(true);
      const userPhone = localStorage.getItem('userPhone');
      
      if (!userPhone) {
        throw new Error('Please log in first');
      }

      const response = await fetch(`http://127.0.0.1:8000/api/payments/sub-admin-bookings/?user_phone=${userPhone}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch bookings');
      }

      const data = await response.json();
      
      
      
      const bookingsArray = data.bookings || (Array.isArray(data) ? data : [])
      const templeData = data.temple || {}

      const enriched = (bookingsArray || []).map(b => {
        const id = b.id || b.payment_id || b.paymentId
        const meetStarted = (b.meet_started === true) || (b.meeting_started === true) || false
        const userName = b.customer_name || b.user_name || b.user_name || ''
        const userPhone = b.customer_phone || b.user_phone || b.userPhone || ''
        return {
          ...b,
          id,
          user_name: userName,
          user_phone: userPhone,
          
          meet_started: meetStarted,
          meeting_started: meetStarted,
          
          can_start_stream: !meetStarted,
          can_end_stream: !!meetStarted
        }
      })

      setBookings(enriched);
      setTempleInfo({
        name: templeData.name || data.temple_name || data.sub_admin_name || null,
        id: templeData.id || data.temple_id || null,
        sub_admin_name: data.sub_admin_name || (templeData && templeData.sub_admin_name) || null,
        total_bookings: data.total_bookings || (bookingsArray && bookingsArray.length) || 0,
        online_bookings: data.online_bookings || 0,
        offline_bookings: data.offline_bookings || 0
      })
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStartStream = async (booking) => {
    try {
      setSelectedBooking(booking);
  setShowStreamModal(true);
    } catch (error) {
      alert('Error starting stream: ' + error.message);
    }
  };

  const handleEndStream = async (booking) => {
    try {
      const bookingId = booking.id || booking.payment_id || booking.paymentId
      const res = await fetch(`http://127.0.0.1:8000/api/payments/meet/end/${bookingId}/`, { method: 'POST' });
      if (!res.ok) {
        const text = await res.text()
        alert('Failed to end stream: ' + text)
        return
      }
      
      setBookings(prev => prev.map(b => {
        const bid = b.id || b.payment_id || b.paymentId
        const targetId = booking.id || booking.payment_id || booking.paymentId
        if (String(bid) === String(targetId)) {
          return { ...b, meet_started: false, meeting_end_time: new Date().toISOString(), can_end_stream: false, can_start_stream: false }
        }
        return b
      }))
      
      fetchSubAdminBookings()
    } catch (e) {
      alert('Failed to end stream: ' + e.message)
    }
  }

  const handleStreamStarted = () => {
    
    fetchSubAdminBookings();
  setShowStreamModal(false);
    setSelectedBooking(null);
  };

  const handleStreamEnded = () => {
    
    fetchSubAdminBookings();
  setShowStreamModal(false);
    setSelectedBooking(null);
  };

  const filteredBookings = bookings.filter(booking => {
    switch (filter) {
      case 'online':
        return booking.service_mode === 'online';
      case 'offline':
        return booking.service_mode === 'temple_visit';
      case 'active_streams':
        return booking.meeting_started;
      default:
        return true;
    }
  });

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-green-500"></div>
          <p className="mt-4 text-gray-600">Loading bookings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="text-red-500 text-xl mb-4">⚠️ Error</div>
          <p className="text-gray-700">{error}</p>
          <button 
            onClick={fetchSubAdminBookings}
            className="mt-4 px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Sub Admin Dashboard</h1>
              <p className="text-gray-600 mt-1">Welcome, {templeInfo?.sub_admin_name}</p>
              <p className="text-lg font-semibold text-green-600 mt-2">{templeInfo?.name}</p>
            </div>
            <button
              onClick={fetchSubAdminBookings}
              className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
            >
              🔄 Refresh
            </button>
          </div>
          
          {}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{templeInfo?.total_bookings}</div>
              <div className="text-blue-800 text-sm">Total Bookings</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{templeInfo?.online_bookings}</div>
              <div className="text-green-800 text-sm">Online Bookings</div>
            </div>
            <div className="bg-orange-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-orange-600">{templeInfo?.offline_bookings}</div>
              <div className="text-orange-800 text-sm">Temple Visits</div>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {bookings.filter(b => b.meeting_started).length}
              </div>
              <div className="text-purple-800 text-sm">Active Streams</div>
            </div>
          </div>
        </div>

        {}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'All Bookings', count: bookings.length },
              { key: 'online', label: 'Online Events', count: templeInfo?.online_bookings },
              { key: 'offline', label: 'Temple Visits', count: templeInfo?.offline_bookings },
              { key: 'active_streams', label: 'Active Streams', count: bookings.filter(b => b.meeting_started).length }
            ].map(filterOption => (
              <button
                key={filterOption.key}
                onClick={() => setFilter(filterOption.key)}
                className={`px-4 py-2 rounded-md transition-colors ${
                  filter === filterOption.key
                    ? 'bg-green-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {filterOption.label} ({filterOption.count})
              </button>
            ))}
          </div>
        </div>

        {}
        <div className="bg-white rounded-lg shadow-md">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              {filter === 'all' ? 'All Bookings' : 
               filter === 'online' ? 'Online Event Bookings' :
               filter === 'offline' ? 'Temple Visit Bookings' :
               'Active Streaming Sessions'}
            </h2>
            <p className="text-sm text-gray-600">Manage temple bookings and live streams</p>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 text-6xl mb-4">📋</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No bookings found</h3>
              <p className="text-gray-600">
                {filter === 'online' ? 'No online event bookings yet.' :
                 filter === 'offline' ? 'No temple visit bookings yet.' :
                 filter === 'active_streams' ? 'No active streams running.' :
                 'No bookings available for your temple.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredBookings.map((booking) => (
                <div key={booking.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {}
                      <div className="flex items-center mb-3">
                        <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white font-semibold">
                          {(booking.user_name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="ml-3">
                          <h3 className="text-lg font-medium text-gray-900">{booking.user_name}</h3>
                          <div className="text-sm text-gray-600">
                            📞 {booking.user_phone}
                            {booking.user_email && ` • ✉️ ${booking.user_email}`}
                          </div>
                        </div>
                        <div className="ml-auto">
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                            booking.service_mode === 'online' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-orange-100 text-orange-800'
                          }`}>
                            {booking.service_mode === 'online' ? '🌐 Online Event' : '🏛️ Temple Visit'}
                          </span>
                        </div>
                      </div>

                      {}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                          <h4 className="font-semibold text-gray-900">{booking.event_title}</h4>
                          {booking.event_description && (
                            <p className="text-sm text-gray-600 mt-1">{booking.event_description}</p>
                          )}
                          <div className="text-sm text-gray-500 mt-2">
                            🕒 {booking.event_time} • ⏱️ {booking.event_duration}
                          </div>
                        </div>
                        <div className="text-right md:text-left">
                          <div className="text-lg font-semibold text-green-600">₹{booking.amount}</div>
                          <div className="text-sm text-gray-500">
                            Booked: {new Date(booking.booking_date).toLocaleString()}
                          </div>
                          {booking.meeting_start_time && (
                            <div className="text-sm text-purple-600">
                              Stream started: {new Date(booking.meeting_start_time).toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>

                      {}
                      {booking.service_mode === 'online' && (
                        <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                          <div className="flex items-center">
                            {booking.meeting_started ? (
                              <>
                                <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse mr-2"></div>
                                <span className="text-sm font-medium text-red-700">🔴 Live Streaming</span>
                                {booking.zoom_meeting_id && (
                                  <span className="text-xs text-gray-600 ml-2">
                                    Meeting ID: {booking.zoom_meeting_id}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="w-3 h-3 bg-gray-400 rounded-full mr-2"></div>
                                <span className="text-sm text-gray-600">Ready to stream</span>
                              </>
                            )}
                          </div>
                          
                          <div className="flex gap-2">
                            {booking.can_start_stream && (
                              <button
                                onClick={() => handleStartStream(booking)}
                                className="px-4 py-2 bg-green-500 text-white text-sm rounded-md hover:bg-green-600 transition-colors"
                              >
                                🎥 Start Stream
                              </button>
                            )}
                            {booking.can_end_stream && (
                              
                              <button
                                onClick={() => handleEndStream(booking)}
                                className="px-4 py-2 bg-red-500 text-white text-sm rounded-md hover:bg-red-600 transition-colors"
                              >
                                ⏹️ End Stream
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {}
  {showStreamModal && selectedBooking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-xl w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Stream Management - {selectedBooking.event_title}</h3>
              <button
        onClick={() => { setShowStreamModal(false); setSelectedBooking(null); }}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-4">Use a YouTube Live URL to start streaming. Paste the watch URL or short youtu.be link below and click <strong>Start Stream</strong>.</p>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">YouTube Live URL</label>
              <input
                type="text"
                value={youtubeUrlInput}
                onChange={(e) => setYoutubeUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID"
                className="w-full px-3 py-2 border rounded-md"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={async () => {
                  try {
                    const body = youtubeUrlInput ? JSON.stringify({ youtube_url: youtubeUrlInput }) : JSON.stringify({});
                    
                    const bookingId = selectedBooking.id || selectedBooking.payment_id || selectedBooking.paymentId
                    const res = await fetch(`http://127.0.0.1:8000/api/payments/meet/start/${bookingId}/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
                    if (res.ok) {
                        
                        setBookings(prev => prev.map(b => {
                          const bid = b.id || b.payment_id || b.paymentId
                          if (String(bid) === String(bookingId)) {
                            return { ...b, meet_started: true, meeting_start_time: new Date().toISOString(), can_start_stream: false, can_end_stream: true }
                          }
                          return b
                        }))
                        handleStreamStarted();
                        setYoutubeUrlInput('');
                    } else {
                      const text = await res.text();
                      alert('Failed to start stream: ' + text);
                    }
                  } catch (e) { alert(e.message) }
                }}
                className="px-4 py-2 bg-green-600 text-white rounded"
              >Start Stream</button>

              <button
                onClick={async () => {
                  try {
                    const bookingId = selectedBooking.id || selectedBooking.payment_id || selectedBooking.paymentId
                    const res = await fetch(`http://127.0.0.1:8000/api/payments/meet/end/${bookingId}/`, { method: 'POST' });
                    if (res.ok) {
                      handleStreamEnded();
                    } else {
                      const text = await res.text();
                      alert('Failed to end stream: ' + text);
                    }
                  } catch (e) { alert(e.message) }
                }}
                className="px-4 py-2 bg-red-600 text-white rounded"
              >End Stream</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubAdminDashboard;
