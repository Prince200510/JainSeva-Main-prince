import { useState, useEffect } from 'react'
import bankImg from '../assets/bank.png'
import templeImg from '../assets/temple.png'

function PanditDetails({ temple, onBack }) {
  const [revenueData, setRevenueData] = useState({
    totalRevenue: 0,
    transactions: []
  })
  const [loading, setLoading] = useState(true)
  const [priest, setPriest] = useState(null)
  const [priestLoading, setPriestLoading] = useState(false)

  useEffect(() => {
    if (temple) {
      fetchTempleRevenue()
    }
  }, [temple])

  const fetchTempleRevenue = async () => {
    try {
      setLoading(true)
      const response = await fetch(`http://127.0.0.1:8000/api/auth/temple-revenue/${temple.id}/`)
      
      if (response.ok) {
        const data = await response.json()
        
        const transactions = data.transactions || []
        const apiTotal = data.total_revenue || 0
        const computedTotal = transactions.reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0)
        const finalTotal = apiTotal && apiTotal > 0 ? apiTotal : computedTotal

        setRevenueData({
          totalRevenue: finalTotal,
          transactions: transactions,
          summary: data.summary || {}
        })
      } else {
        
        setRevenueData({
          totalRevenue: 0,
          transactions: [],
          summary: {}
        })
      }
    } catch (error) {
      
      setRevenueData({
        totalRevenue: 0,
        transactions: [],
        summary: {}
      })
    } finally {
      setLoading(false)
    }
  }

  
  const formatINR = (amount, { withSymbol = true, withSuffix = false } = {}) => {
    if (amount === null || amount === undefined) return withSymbol ? '₹0' : '0'
    const num = Number(amount) || 0
    const formatted = num.toLocaleString('en-IN', { maximumFractionDigits: 0 })
    const prefix = withSymbol ? '₹' : ''
    const suffix = withSuffix ? ' Rs' : ''
    return `${prefix}${formatted}${suffix}`.trim()
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: '2-digit'
    })
  }

  
  const getAge = (dob) => {
    if (!dob) return null
    try {
      const d = new Date(dob)
      if (isNaN(d.getTime())) return null
      const diff = Date.now() - d.getTime()
      const ageDt = new Date(diff)
      return Math.abs(ageDt.getUTCFullYear() - 1970)
    } catch (e) { return null }
  }

  
  useEffect(() => {
    if (!temple || !temple.id) return
    const fetchPriestForTemple = async () => {
      setPriestLoading(true)
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/auth/temple-priest/${temple.id}/`)
        if (!res.ok) {
          setPriest(null)
          return
        }
        const json = await res.json()
        setPriest(json)
      } catch (e) {
        setPriest(null)
      } finally {
        setPriestLoading(false)
      }
    }
    fetchPriestForTemple()
  }, [temple])

  const getTransactionStyle = (transaction) => {
    const rawStatus = (transaction.status || transaction.description || '').toLowerCase()
    const isPending = rawStatus.includes('pending')
    const isFailed = rawStatus.includes('fail') || rawStatus.includes('cancel') || rawStatus.includes('reject')
    const isTransferred = rawStatus.includes('transfer') || rawStatus.includes('completed') || (!isPending && !isFailed)
    
    let cardStyle = 'bg-white'
    let badgeClass = 'bg-green-100 text-green-800'
    let label = transaction.description || 'Transferred to Mandir'
    
    if (isTransferred) {
      cardStyle = 'bg-white'
      badgeClass = 'bg-green-100 text-green-800'
      label = 'Transferred to Mandir'
    }
    if (isPending) {
      cardStyle = 'bg-orange-50'
      badgeClass = 'bg-orange-100 text-orange-800'
      label = 'Pending Transfer'
    }
    if (isFailed) {
      cardStyle = 'bg-red-50'
      badgeClass = 'bg-red-100 text-red-800'
      label = 'Failed'
    }
    
    return { cardStyle, badgeClass, label }
  }

  if (!temple) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F7F8FA] to-[#E9ECF3] flex items-center justify-center">
        <div className="text-center">
          <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p className="text-gray-600">No temple selected. Please go back and select a temple.</p>
          <button 
            onClick={onBack}
            className="mt-4 px-4 py-2 bg-[#638973] text-white rounded-lg hover:bg-[#4e6c5a] transition-colors"
          >
            Back to Temple List
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white flex flex-col max-w-md mx-auto">
      {}
      <div className="flex items-center justify-between px-4 py-3 bg-white">
        <button 
          onClick={onBack}
          className="flex items-center text-gray-800"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-gray-900">Pandit Details</h1>
        <div className="w-6"></div>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50">
        {}
        <div className="px-4 pt-2 pb-6">
          <div className="bg-white rounded-2xl p-5 flex gap-4 shadow-sm">
            <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0 ring-1 ring-gray-200">
              {(() => {
                const photoSrc = (priest && (priest.photo || priest.image_url)) || temple.priest_photo?.url || temple.image_url || templeImg
                return <img src={photoSrc} alt={(priest && priest.name) || temple.name} className="w-full h-full object-cover" onError={(e)=>{e.target.src=templeImg}} />
              })()}
            </div>
            <div className="flex-1 min-w-0">
              {(() => {
                const displayName = priest?.name || temple.priest_name || temple.name
                const displayAge = priest?.dob ? getAge(priest.dob) : (temple.dob ? getAge(temple.dob) : null)
                const displayYears = priest?.years_experience ?? temple.years_experience ?? null
                const displayLang = priest?.language || temple.priest_language || temple.language || 'Sindhi'
                const displayTiming = (priest && priest.assigned_temple && priest.assigned_temple.timing) || temple.timing || ''
                const displayAddr = (priest && priest.assigned_temple && (priest.assigned_temple.address || priest.assigned_temple.location)) || temple.address || 'Andheri(W), Near Juhu'
                return (
                  <>
                    <h2 className="text-[17px] font-semibold text-gray-900 leading-snug mb-1">{displayName}{displayAge ? ` | ${displayAge} Years` : ''}</h2>
                    <p className="text-[15px] font-semibold text-gray-900 mb-3 leading-none">₹ {formatINR(revenueData.totalRevenue || 0, { withSymbol:false })} Rs</p>
                    <div className="space-y-1">
                      <div className="flex items-start text-[13px] text-gray-700 leading-snug">
                        <svg className="w-4 h-4 mr-2 mt-[1px]" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg>
                        <span>{temple.online ? 'Online' : ''}{temple.online && temple.offline ? ' | ' : ''}{temple.offline ? 'Offline' : ''}</span>
                      </div>
                      <div className="flex items-start text-[13px] text-gray-700 leading-snug">
                        <svg className="w-4 h-4 mr-2 mt-[1px]" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.802 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.802-2.034a1 1 0 00-1.175 0l-2.802 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
                        <span>{displayLang} • {displayYears ? `${displayYears} Years of Exp` : ''}</span>
                      </div>
                      <div className="flex items-start text-[13px] text-gray-700 leading-snug">
                        <svg className="w-4 h-4 mr-2 mt-[1px]" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"/></svg>
                        <span className="truncate">{displayAddr}</span>
                      </div>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        </div>

        {}
        <div className="px-4 pb-4">
          <h3 className="text-[15px] font-semibold text-gray-900 mb-3 tracking-tight">This month</h3>
          <div className="bg-white rounded-2xl p-5 border border-gray-200">
            <p className="text-sm font-medium text-gray-800 mb-4">Total Revenue: {formatINR(revenueData.totalRevenue || 0, { withSymbol: false })} Rs</p>
            <div className="flex items-center justify-between select-none">
              <div className="flex flex-col items-center">
                <img src={bankImg} alt="Bank" className="w-12 h-12 mb-1 object-contain" />
                <span className="text-xs text-gray-600 font-medium">Bank</span>
              </div>
              <div className="flex-1 px-4">
                <div className="w-full h-px border-t border-dashed border-gray-300 relative">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-5 h-5 bg-white rounded-full border-2 border-gray-300"></div>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-center opacity-70">
                <img src={templeImg} alt="Temple" className="w-12 h-12 mb-1 object-contain" />
                <span className="text-xs text-gray-400 font-medium">Temple</span>
              </div>
            </div>
          </div>
        </div>

        {}
        <div className="px-4 pb-6">
          <h3 className="text-base font-semibold text-gray-900 mb-3">History</h3>
          
          {loading ? (
            <div className="text-center py-8">
              <div className="w-8 h-8 border-2 border-[#638973] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <div className="text-gray-500">Loading transactions...</div>
            </div>
          ) : revenueData.transactions && revenueData.transactions.length > 0 ? (
            <div className="space-y-3">
              {revenueData.transactions.map((transaction, index) => {
                const { cardStyle, badgeClass, label } = getTransactionStyle(transaction)
                
                return (
                  <div key={transaction.id || index} className={`rounded-lg p-4 ${cardStyle}`}> 
                    <div className="flex justify-between items-start mb-2">
                      <p className="text-lg font-semibold text-gray-900">{formatINR(transaction.amount, { withSymbol: false })} Rs</p>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${badgeClass}`}>
                        {formatDate(transaction.created_at || transaction.date || new Date().toISOString())}
                      </div>
                    </div>
                    <p className="text-sm text-gray-700 mb-1">{label}</p>
                    {transaction.customer_name && (
                      <p className="text-xs text-gray-500">Customer: {transaction.customer_name}</p>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <div className="text-gray-500">No transactions found</div>
              <p className="text-sm text-gray-400 mt-2">
                Payments will appear here once bookings are made and completed.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PanditDetails