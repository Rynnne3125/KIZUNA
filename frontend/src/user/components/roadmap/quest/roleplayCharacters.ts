export type SpeakerGender = 'female' | 'male';

export interface RoleplayCharacter {
  role: SpeakerGender;
  name: string;
  shortName: string;
  subtitle: string;
  avatar: string;
  voiceLabel: string;
}

export const ROLEPLAY_CHARACTERS: Record<SpeakerGender, RoleplayCharacter> = {
  female: {
    role: 'female',
    name: 'Aoi (葵)',
    shortName: 'Aoi',
    subtitle: 'Bạn đồng hành người Nhật',
    avatar: '/images/avatars/partner-female.jpg',
    voiceLabel: 'Giọng nữ tự nhiên'
  },
  male: {
    role: 'male',
    name: 'Haruto (陽翔)',
    shortName: 'Haruto',
    subtitle: 'Đồng nghiệp người Nhật',
    avatar: '/images/avatars/partner-male.jpg',
    voiceLabel: 'Giọng nam tự nhiên'
  }
};

export function getCoachLabel(coachMode?: string): string {
  if (coachMode === 'AI_LIVE' || coachMode === 'LOCAL_LLM') return 'Phản hồi theo ngữ cảnh';
  return 'Chế độ luyện tập nhanh';
}

export function cleanLearnerText(raw: string): string {
  return (raw || '')
    .replace(/từ\s+Whitelist/gi, 'từ vựng bài học')
    .replace(/từ\s+từ\s+vựng\s+bài\s+học/gi, 'từ vựng bài học')
    .replace(/Whitelist/gi, 'từ vựng bài học')
    .replace(/AI Sensei/gi, 'Hội thoại 1-1')
    .replace(/SRS/g, 'ôn lại sau');
}
