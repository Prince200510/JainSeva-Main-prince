
export const razorpayConfig = {
  key_id: 'rzp_test_R60owClmDqneC6',
  key_secret: '3voe2LvgZNXbbgIk7qen0Rys',
  currency: 'INR',
  name: 'Temple Booking',
  description: 'Payment for temple booking',
  theme: {
    color: '#16a34a'
  }
}

export const loadRazorpay = () => {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => {
      resolve(true)
    }
    script.onerror = () => {
      resolve(false)
    }
    document.body.appendChild(script)
  })
}
