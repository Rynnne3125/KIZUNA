import React from 'react';
import { ROLEPLAY_CHARACTERS, type SpeakerGender } from './roleplayCharacters';

interface ConversationRolePickerProps {
  onSelectRole: (role: SpeakerGender) => void;
  onBackToSample: () => void;
}

export const ConversationRolePicker: React.FC<ConversationRolePickerProps> = ({
  onSelectRole,
  onBackToSample
}) => (
  <div className="space-y-5 py-2">
    <div className="text-center space-y-1.5">
      <h4 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
        Bạn muốn vào vai nào trong tình huống này?
      </h4>
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
        Nhân vật còn lại sẽ lắng nghe, trò chuyện trực tiếp bằng giọng Nhật Bản và góp ý nhẹ nhàng để bạn nói tự nhiên hơn.
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto">
      {(['female', 'male'] as SpeakerGender[]).map(role => {
        const me = ROLEPLAY_CHARACTERS[role];
        const other = ROLEPLAY_CHARACTERS[role === 'female' ? 'male' : 'female'];
        return (
          <button
            key={role}
            type="button"
            onClick={() => onSelectRole(role)}
            className="group rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-500 bg-white dark:bg-slate-900 p-5 text-center space-y-3 transition-all cursor-pointer shadow-xs hover:shadow-md"
          >
            <img
              src={me.avatar}
              alt={me.name}
              className="w-24 h-24 rounded-full object-cover mx-auto border-2 border-slate-200 dark:border-slate-600 group-hover:border-emerald-500 transition-colors"
            />
            <div>
              <div className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Đóng vai {me.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Trò chuyện 1-1 cùng <b className="text-slate-700 dark:text-slate-200">{other.shortName}</b> ({other.voiceLabel.toLowerCase()})
              </div>
            </div>
            <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-xl bg-emerald-600 group-hover:bg-emerald-700 text-white text-xs font-extrabold">
              Bắt đầu vai {me.shortName}
            </span>
          </button>
        );
      })}
    </div>

    <div className="text-center pt-1">
      <button
        type="button"
        onClick={onBackToSample}
        className="text-xs font-bold text-slate-500 dark:text-slate-400 underline hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
      >
        ← Nghe lại hội thoại mẫu
      </button>
    </div>
  </div>
);
