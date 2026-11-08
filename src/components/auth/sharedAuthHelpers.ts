export {
  AUTH_INSTITUTION_TYPES,
  AUTH_ROLES,
  AUTH_TEACHER_SUBJECTS,
  type AuthIdentifierKind,
} from '../../features/auth/types';

export {
  detectIdentifierKind,
  extractErrorMessage,
  isCredentialMismatchError,
  isOAuthRedirectMismatchError,
} from '../../features/auth/hooks/useAuthIdentifier';
