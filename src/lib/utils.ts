
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    // Check if date is valid
    if (isNaN(dateObj.getTime())) {
      return 'Invalid Date';
    }
    
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch (error) {
    return 'Invalid Date';
  }
}

export function isExpiringSoon(expirationDate: string | Date): boolean {
  try {
    const expiry = typeof expirationDate === 'string' ? new Date(expirationDate) : expirationDate;
    
    // Check if date is valid
    if (isNaN(expiry.getTime())) {
      return false;
    }
    
    const today = new Date();
    const daysUntilExpiry = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilExpiry <= 7 && daysUntilExpiry > 0;
  } catch (error) {
    return false;
  }
}

export function formatDateSafely(dateString: string | null | undefined): string {
  if (!dateString) return 'Not set';
  
  try {
    const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateString) ? dateString+'T12:00:00' : dateString);
    if (isNaN(date.getTime())) {
      return 'Invalid date';
    }
    return date.toLocaleDateString();
  } catch (error) {
    return 'Invalid date';
  }
}

/**
 * Calculate days until expiration safely
 */
export function getDaysUntilExpirationSafely(expirationDate: string | null | undefined): number | null {
  if (!expirationDate) return null;
  
  try {
    const expDate = new Date(expirationDate);
    if (isNaN(expDate.getTime())) {
      return null;
    }
    
    const today = new Date();
    const diffTime = expDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  } catch (error) {
    return null;
  }
}

// Date-only legacy values are calendar dates, never UTC-midnight instants.
export function formatExpiration(dateString: string | null | undefined): string {
 if(!dateString)return 'Not verified';
 if(/^\d{4}-\d{2}-\d{2}$/.test(dateString))return formatDateSafely(dateString);
 const date=new Date(dateString);
 return Number.isNaN(date.getTime())?'Not verified':date.toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
}
