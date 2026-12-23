'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import CircularProgress from '@mui/material/CircularProgress';
import styles from './DashboardProfileForm.module.css';

// Matches the server's byte-sniffed allow-list (src/lib/imageSniff.ts) and the avatars
// bucket's allowed_mime_types; checked here only to fail fast before uploading.
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

type ProfileFormProps = {
  playerId: string;
  firstName: string;
  lastName: string;
  phone: string;
  handicap: string;
  ghinNumber: string;
  ghinClub: string;
  /** From team_rosters.handicap_at_event for the active event; read-only in UI */
  officialEventHandicap: number | null;
  profileImageUrl?: string;
  readOnly?: boolean;
};

export default function DashboardProfileForm({
  firstName,
  lastName,
  phone,
  handicap,
  ghinNumber,
  ghinClub,
  officialEventHandicap,
  profileImageUrl = '',
  readOnly = false,
}: ProfileFormProps) {
  const router = useRouter();
  const [firstNameValue, setFirstNameValue] = useState(firstName);
  const [lastNameValue, setLastNameValue] = useState(lastName);
  const [phoneValue, setPhoneValue] = useState(phone);
  const [handicapValue, setHandicapValue] = useState(handicap);
  const [ghinNumberValue, setGhinNumberValue] = useState(ghinNumber);
  const [ghinClubValue, setGhinClubValue] = useState(ghinClub);
  const [profileImage, setProfileImage] = useState(profileImageUrl);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError('Please select a PNG, JPEG, or WebP image');
      return;
    }

    // Validate file size (max 500KB)
    if (file.size > 500 * 1024) {
      setError('Image size must be less than 500KB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/player/profile-image', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || 'Failed to upload image');
      }

      setProfileImage(result.imageUrl);
      
      // Refresh the page to update server component data
      router.refresh();
      setSuccess('Profile picture updated!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to upload image';
      setError(message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly) return; // Prevent submission in read-only mode
    
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/player/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstNameValue,
          lastName: lastNameValue,
          phone: phoneValue,
          handicap: handicapValue,
          ghinNumber: ghinNumberValue,
          ghinClub: ghinClubValue,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to update profile.');
      }

      setSuccess('Profile updated.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update profile.';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} className={styles.form}>
      {error && <Alert severity="error">{error}</Alert>}
      {success && <Alert severity="success">{success}</Alert>}
      
      <Box className={styles.headerRow}>
        <Avatar
          src={profileImage || undefined}
          alt={`${firstNameValue} ${lastNameValue}`}
          className={styles.avatar}
          imgProps={{
            onError: (e) => {
              console.error('Avatar image failed to load:', profileImage);
              console.error('Error:', e);
            },
            crossOrigin: 'anonymous'
          }}
        >
          {!profileImage && firstNameValue && lastNameValue && `${firstNameValue[0]}${lastNameValue[0]}`}
        </Avatar>
        {!readOnly && (
          <Box>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              className={styles.fileInput}
              onChange={handleImageUpload}
            />
            <IconButton
              color="primary"
              aria-label="upload picture"
              component="span"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <CircularProgress size={24} /> : <PhotoCamera />}
            </IconButton>
          </Box>
        )}
      </Box>
      <TextField
        label="First name"
        value={firstNameValue}
        onChange={(event) => setFirstNameValue(event.target.value)}
        disabled={readOnly}
        InputProps={{ readOnly }}
      />
      <TextField
        label="Last name"
        value={lastNameValue}
        onChange={(event) => setLastNameValue(event.target.value)}
        fullWidth
        required
        disabled={readOnly}
        InputProps={{ readOnly }}
      />
      <TextField
        label="Phone"
        value={phoneValue}
        onChange={(event) => setPhoneValue(event.target.value)}
        fullWidth
        disabled={readOnly}
        InputProps={{ readOnly }}
      />
      <TextField
        label="GHIN Handicap"
        type="number"
        value={handicapValue}
        onChange={(event) => setHandicapValue(event.target.value)}
        fullWidth
        disabled={readOnly}
        InputProps={{ readOnly }}
        inputProps={{ step: '0.1' }}
      />
      <TextField
        label="GHIN Number"
        value={ghinNumberValue}
        onChange={(event) => setGhinNumberValue(event.target.value)}
        fullWidth
        disabled={readOnly}
        InputProps={{ readOnly }}
      />
      <TextField
        label="GHIN Club"
        value={ghinClubValue}
        onChange={(event) => setGhinClubValue(event.target.value)}
        fullWidth
        disabled={readOnly}
        InputProps={{ readOnly }}
      />
      <TextField
        label="Official Event Handicap"
        value={officialEventHandicap === null ? 'Not set' : String(officialEventHandicap)}
        fullWidth
        disabled
        InputProps={{ readOnly: true }}
      />
      {!readOnly && (
        <Button type="submit" variant="contained" disabled={saving}>
          {saving ? 'Saving...' : 'Save updates'}
        </Button>
      )}
    </Box>
  );
}
