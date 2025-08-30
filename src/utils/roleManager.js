
const API_BASE = 'http://127.0.0.1:8000/api'

export const RoleManager = {
  
  async getUserRole(phone) {
    try {
      const response = await fetch(`${API_BASE}/auth/get-user-role/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone })
      })
      
      const data = await response.json()
      
      if (response.ok) {
        
        localStorage.setItem('user', JSON.stringify(data))
        return data
      } else {
        return null
      }
    } catch (error) {
      return null
    }
  },

  
  isSuperAdmin(phone) {
    return phone === '9999999999'
  },

  
  hasPermission(user, permission) {
    return user?.permissions?.includes(permission) || false
  },

  
  async createSubAdmin(requesterPhone, subAdminData) {
    try {
      const response = await fetch(`${API_BASE}/auth/create-sub-admin/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requester_phone: requesterPhone,
          ...subAdminData
        })
      })
      
      return await response.json()
    } catch (error) {
      return { error: 'Failed to create sub admin' }
    }
  },

  async listSubAdmins(requesterPhone) {
    try {
      const response = await fetch(`${API_BASE}/auth/list-sub-admins/?requester_phone=${requesterPhone}`)
      return await response.json()
    } catch (error) {
      return { error: 'Failed to list sub admins' }
    }
  },

  async deleteSubAdmin(requesterPhone, phoneToDelete) {
    try {
      const response = await fetch(`${API_BASE}/auth/delete-sub-admin/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requester_phone: requesterPhone,
          phone: phoneToDelete
        })
      })
      
      return await response.json()
    } catch (error) {
      return { error: 'Failed to delete sub admin' }
    }
  },

  
  canBookEvents(userRole) {
    return userRole === 'user'
  },

  canManageAllTemples(userRole) {
    return userRole === 'super_admin'
  },

  canManageAssignedTemple(userRole) {
    return userRole === 'sub_admin'
  },

  canCreateSubAdmins(userRole, phone) {
    return userRole === 'super_admin' && phone === '9999999999'
  },

  
  getAccessDeniedMessage(userRole, action) {
    const messages = {
      super_admin: {
        book: 'Super admins cannot book events. Only regular users can make bookings.',
        default: 'Super admins manage the system but cannot perform user actions.'
      },
      sub_admin: {
        book: 'Sub admins cannot book events. Only regular users can make bookings.',
        default: 'Sub admins manage their assigned temple but cannot perform user actions.'
      },
      user: {
        admin: 'Regular users cannot access admin functions.',
        default: 'You do not have permission to perform this action.'
      }
    }

    return messages[userRole]?.[action] || messages[userRole]?.default || 'Access denied.'
  }
}
