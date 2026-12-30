import { useEffect, useState } from 'react';
import type { Milestone, Stage } from '../../types/kizuna';
import { readReviewMistakes } from '../../services/offlineReviewHistory';
import { useSrsRound, type SrsRoundSummary } from '../../services/srsRoundHistory';

interface Props {
  userId: string;
  visible: boolean;
  lessons: Milestone[];
  stages: Stage[];
  onOpenLesson: (lesson: Milestone, review?: SrsRoundSummary) => void;
}

export function OfflineReviewPanel({ userId, visible, lessons, stages, onOpenLesson }: Props) {
  const [lessonId, setLessonId] = useState<string>();
  const [matchedTerms, setMatchedTerms] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const mistakes = readReviewMistakes(userId);
  const history = JSON.stringify(mistakes);
  const round = useSrsRound(userId);
  const srsLesson = round?.cardsToReview?.length ? lessons.find(item => item.id === round.milestoneId) : undefined;
  const lesson = srsLesson ?? lessons.find(item => item.id === lessonId);
  const stage = lesson && stages.find(item => item.id === (lesson.stageId || lesson.stage_id));

  useEffect(() => {
    const savedMistakes = readReviewMistakes(userId);
    setLessonId(undefined);
    setMatchedTerms([]);
    setFailed(false);
    if (srsLesson || !savedMistakes?.length || !lessons.length) return;

    let cancelled = false;
    void import('../../services/offlineReviewModel')
      .then(({ rankOfflineReview }) => rankOfflineReview(savedMistakes, lessons))
      .then(([suggestion]) => {
        if (!cancelled) {
          setLessonId(suggestion?.lesson.id);
          setMatchedTerms(suggestion?.matchedTerms ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => { cancelled = true; };
  }, [userId, history, lessons, srsLesson]);

  if (!visible) return null;

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-slate-900">
      <div>
        <h2 className="font-extrabold text-slate-900 dark:text-white">Ôn tập ngoại tuyến</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Bạn đang ngoại tuyến, hãy ôn tập lại những phần chưa nắm vững nhé.
        </p>
        {lesson && stage ? (
          <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white" aria-live="polite">
            {stage.jlptLevel ?? stage.jlpt_level} · Chặng {stage.orderIndex ?? stage.order_index} · {lesson.title}
            {srsLesson && ` · ${round?.cardsToReview?.length} thẻ cần ôn`}
            {!srsLesson && matchedTerms.length > 0 && ` · Khớp: ${matchedTerms.join(', ')}`}
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300" role="status">
            {!mistakes?.length ? 'Chưa có câu sai đã lưu trên thiết bị này.'
              : !lessons.length ? 'Chưa có bài đã mở khóa để ôn.'
                : failed ? 'Không thể gợi ý bài ôn lúc này.'
                  : 'Đang tìm bài cần ôn…'}
          </p>
        )}
      </div>
      {lesson && stage && (
        <button type="button" onClick={() => onOpenLesson(lesson, srsLesson ? round ?? undefined : undefined)}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700">
          Ôn bài ngay
        </button>
      )}
    </section>
  );
}
