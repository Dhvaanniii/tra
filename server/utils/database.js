/**
 * Database utility functions for better error handling and validation
 */

export function validateInputs(inputs) {
  const errors = [];
  
  for (const [key, value] of Object.entries(inputs)) {
    if (value === undefined || value === null) {
      errors.push(`Missing required parameter: ${key}`);
    } else if (typeof value === 'string' && value.trim() === '') {
      errors.push(`Empty string not allowed for parameter: ${key}`);
    }
  }
  
  return errors;
}

export function handleDatabaseError(err, operation) {
  console.error(`Database error during ${operation}:`, err);
  
  // Log detailed error information for debugging
  if (err.originalError) {
    console.error('Original error:', err.originalError);
  }
  
  if (err.code) {
    console.error('Error code:', err.code);
  }
  
  // Return appropriate error message based on error type
  if (err.message && err.message.includes('timeout')) {
    return { status: 504, message: 'Database timeout. Please try again later.' };
  }
  
  if (err.message && err.message.includes('connection')) {
    return { status: 503, message: 'Database connection error. Please try again later.' };
  }
  
  return { status: 500, message: 'Database operation failed. Please try again later.' };
}

export function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  
  // Remove potentially harmful characters
  return input.replace(/['";\-\\]/g, '');
}