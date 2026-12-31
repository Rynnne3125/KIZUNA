import React, { useEffect, useState } from 'react';
import { loadCharStrokeData, type CharStrokeBundle } from './vocabWritingHelpers';
import { VocabWritingObservationPanel } from './VocabWritingObservationPanel';
import { VocabWritingPracticePanel } from './VocabWritingPracticePanel';

interface VocabWritingBoardProps {
  char: string;
  onCharCompleted: () => void;
}

export const VocabWritingBoard: React.FC<VocabWritingBoardProps> = ({ char, onCharCompleted }) => {
  const [bundle, setBundle] = useState<CharStrokeBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [showGrid, setShowGrid] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadCharStrokeData(char).then(data => {
      if (!cancelled) {
        setBundle(data);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [char]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(268px, 1fr))', gap: 18 }}>
      <VocabWritingObservationPanel
        char={char}
        bundle={bundle}
        loading={loading}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid(g => !g)}
      />
      <VocabWritingPracticePanel
        char={char}
        bundle={bundle}
        showGrid={showGrid}
        onCharCompleted={onCharCompleted}
      />
    </div>
  );
};
