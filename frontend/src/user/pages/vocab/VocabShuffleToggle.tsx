import React from 'react';
import { Shuffle, ArrowUpDown } from 'lucide-react';

interface VocabShuffleToggleProps {
  isShuffle: boolean;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  orderedTitle: string;
  shuffleTitle: string;
  reshuffleTitle: string;
  paddingX?: number;
}

export const VocabShuffleToggle: React.FC<VocabShuffleToggleProps> = ({
  isShuffle,
  onSetShuffle,
  onReshuffle,
  orderedTitle,
  shuffleTitle,
  reshuffleTitle,
  paddingX = 9
}) => {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      background: '#f1ede6',
      borderRadius: 16,
      padding: '2px',
      border: '1px solid #e2ddd5'
    }}>
      <button
        onClick={() => onSetShuffle(false)}
        style={{
          padding: `3px ${paddingX}px`,
          fontSize: 11,
          fontWeight: 700,
          borderRadius: 14,
          border: 'none',
          background: !isShuffle ? '#ffffff' : 'transparent',
          color: !isShuffle ? '#1c2536' : '#78716c',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          boxShadow: !isShuffle ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
          transition: 'all 0.15s ease'
        }}
        title={orderedTitle}
      >
        <ArrowUpDown size={11} />
        <span>Thứ tự có sẵn</span>
      </button>

      <button
        onClick={() => {
          if (isShuffle) {
            onReshuffle();
          } else {
            onSetShuffle(true);
          }
        }}
        style={{
          padding: `3px ${paddingX}px`,
          fontSize: 11,
          fontWeight: 700,
          borderRadius: 14,
          border: 'none',
          background: isShuffle ? '#c53d32' : 'transparent',
          color: isShuffle ? '#ffffff' : '#78716c',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          boxShadow: isShuffle ? '0 1px 2px rgba(197,61,50,0.25)' : 'none',
          transition: 'all 0.15s ease'
        }}
        title={isShuffle ? reshuffleTitle : shuffleTitle}
      >
        <Shuffle size={11} />
        <span>Ngẫu nhiên</span>
      </button>
    </div>
  );
};
