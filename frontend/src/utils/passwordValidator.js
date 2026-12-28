/**
 * Frontend password validation utility
 * Mirrors the backend validation for consistent user experience
 */

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

export const validatePassword = (password) => {
  if (!password || password.length === 0) {
    return {
      isValid: false,
      message: '请输入密码',
      strength: 0
    }
  }

  const errors = []
  let strengthScore = 0

  if (password.length < 8) {
    errors.push('至少 8 个字符')
  } else {
    strengthScore += 1
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('一个大写字母')
  } else {
    strengthScore += 1
  }

  if (!/[a-z]/.test(password)) {
    errors.push('一个小写字母')
  } else {
    strengthScore += 1
  }

  if (!/\d/.test(password)) {
    errors.push('一个数字')
  } else {
    strengthScore += 1
  }

  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    errors.push('一个特殊符号')
  } else {
    strengthScore += 1
  }

  if (errors.length === 0) {
    return {
      isValid: true,
      message: '密码强度很好',
      strength: 5,
      requirements: []
    }
  }

  return {
    isValid: false,
    message: `密码还需要：${errors.join('、')}`,
    strength: strengthScore,
    requirements: errors
  }
}

/**
 * Get visual feedback for password strength. `color` is a Mantine palette name
 * rather than a hex value so the meter re-tints with the colour scheme.
 */
export const getPasswordStrengthFeedback = (strength) => {
  switch (strength) {
    case 0:
      return { color: 'red', label: '很弱', percent: 20 }
    case 1:
      return { color: 'orange', label: '较弱', percent: 40 }
    case 2:
      return { color: 'amber', label: '一般', percent: 60 }
    case 3:
      return { color: 'green', label: '较好', percent: 80 }
    case 4:
      return { color: 'green', label: '很好', percent: 90 }
    case 5:
      return { color: 'forest', label: '很强', percent: 100 }
    default:
      return { color: 'gray', label: '未检测', percent: 0 }
  }
}

