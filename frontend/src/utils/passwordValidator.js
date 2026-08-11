/**
 * Frontend password validation utility
 * Mirrors the backend validation for consistent user experience
 */

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

export const validatePassword = (password) => {
  if (!password || password.length === 0) {
    return {
      isValid: false,
      message: 'Password is required',
      strength: 0
    }
  }

  const errors = []
  let strengthScore = 0

  if (password.length < 8) {
    errors.push('At least 8 characters')
  } else {
    strengthScore += 1
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('One uppercase letter')
  } else {
    strengthScore += 1
  }

  if (!/[a-z]/.test(password)) {
    errors.push('One lowercase letter')
  } else {
    strengthScore += 1
  }

  if (!/\d/.test(password)) {
    errors.push('One digit')
  } else {
    strengthScore += 1
  }

  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    errors.push('One special character (!@#$%^&* etc)')
  } else {
    strengthScore += 1
  }

  if (errors.length === 0) {
    return {
      isValid: true,
      message: 'Strong password',
      strength: 5,
      requirements: []
    }
  }

  return {
    isValid: false,
    message: `Password must have: ${errors.join(', ')}`,
    strength: strengthScore,
    requirements: errors
  }
}

/**
 * Get visual feedback for password strength
 */
export const getPasswordStrengthFeedback = (strength) => {
  switch (strength) {
    case 0:
      return { color: '#e74c3c', label: 'Very Weak', percent: 20 }
    case 1:
      return { color: '#e67e22', label: 'Weak', percent: 40 }
    case 2:
      return { color: '#f39c12', label: 'Fair', percent: 60 }
    case 3:
      return { color: '#2ecc71', label: 'Good', percent: 80 }
    case 4:
      return { color: '#27ae60', label: 'Very Good', percent: 90 }
    case 5:
      return { color: '#16a085', label: 'Strong', percent: 100 }
    default:
      return { color: '#95a5a6', label: 'Unknown', percent: 0 }
  }
}

