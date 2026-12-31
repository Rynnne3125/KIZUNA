import React from 'react';
import { GRAMMAR_PAGE_STYLES } from './grammar/grammarStyles';
import { useGrammarStudy } from './grammar/useGrammarStudy';
import { GrammarBookGrid, GrammarHeader, GrammarUnitGrid } from './grammar/GrammarSelectionViews';
import { GrammarUnitHeader } from './grammar/GrammarUnitHeader';
import { GrammarListView } from './grammar/GrammarListView';
import { GrammarFlipView } from './grammar/GrammarFlipView';
import { GrammarQuizView } from './grammar/GrammarQuizView';
import { useSavedCards } from '../hooks/useSavedCards';
import { buildGrammarCardPayload } from '../services/savedCardsService';
import type { GrammarItem } from '../types/kizuna';

export const GrammarPage: React.FC = () => {
  const savedCards = useSavedCards();
  const {
    selectedLevel,
    selectedBook,
    selectedUnit,
    unitGrammarList,
    loadingUnit,
    searchTerm,
    setSearchTerm,
    expandedItemId,
    setExpandedItemId,
    completedUnits,
    currentMode,
    setCurrentMode,
    slideDirection,
    isShuffle,
    isFullscreen,
    studyContainerRef,
    filteredList,
    currentLevelBooks,
    speakJapanese,
    handleSelectLevel,
    handleSelectBook,
    handleSelectUnit,
    handleBackToBooks,
    handleBackToUnits,
    handleSetShuffle,
    handleReshuffleCurrent,
    toggleFullscreen,
    flipActiveIndex,
    isFlipped,
    masteredIds,
    learningIds,
    flipStudyList,
    flipFinished,
    dragX,
    isDragging,
    handleMarkFlipResult,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    restartAllFlip,
    restartUnlearnedFlip,
    quizQuestions,
    quizActiveIndex,
    quizSelectedOptionIndex,
    quizAnswerChecked,
    quizIsCorrect,
    quizIsSkipped,
    quizWrongQuestions,
    quizSkippedQuestions,
    quizCorrectCount,
    quizFinished,
    currentQuestion,
    handleSelectQuizOption,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    restartAllQuiz,
    restartWrongOrSkippedQuiz
  } = useGrammarStudy();

  const handleToggleSaveGrammar = (item: GrammarItem) => {
    void savedCards.toggleSave(buildGrammarCardPayload(item, 'SAVED', selectedLevel));
  };

  return (
    <div className="kizuna-grammar-page" style={{
      maxWidth: 1040,
      margin: '0 auto',
      paddingBottom: 64,
      fontFamily: '"Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }}>
      <style>{GRAMMAR_PAGE_STYLES}</style>

      {/* 1. HEADER MANG PHONG CÁCH NHẬT BẢN HIỆN ĐẠI (和の美学) */}
      <GrammarHeader
        selectedLevel={selectedLevel}
        selectedBook={selectedBook}
        selectedUnit={selectedUnit}
        onSelectLevel={handleSelectLevel}
        onBackToBooks={handleBackToBooks}
        onBackToUnits={handleBackToUnits}
      />

      {/* 2. CHỌN GIÁO TRÌNH CỦA CẤP ĐỘ HIỆN TẠI (Book Cover Wabi-sabi Style) */}
      {!selectedBook && (
        <GrammarBookGrid
          selectedLevel={selectedLevel}
          books={currentLevelBooks}
          onSelectBook={handleSelectBook}
        />
      )}

      {/* 3. DANH SÁCH BÀI HỌC (UNITS) PHONG CÁCH THẺ CHỈ MỤC NHẬT */}
      {selectedBook && !selectedUnit && (
        <GrammarUnitGrid
          book={selectedBook}
          completedUnits={completedUnits}
          onSelectUnit={handleSelectUnit}
          onBackToBooks={handleBackToBooks}
        />
      )}

      {/* 4. KHÔNG GIAN HỌC UNIT (DANH SÁCH + 2 BÀI TẬP: ÔN TẬP & LUYỆN GHI NHỚ) */}
      {selectedBook && selectedUnit && (
        <div>
          <GrammarUnitHeader
            book={selectedBook}
            unit={selectedUnit}
            itemCount={unitGrammarList.length}
            currentMode={currentMode}
            onBackToUnits={handleBackToUnits}
            onSelectListMode={() => setCurrentMode('list')}
            onSelectFlipMode={() => {
              setCurrentMode('flip');
              restartAllFlip();
            }}
            onSelectQuizMode={() => {
              setCurrentMode('quiz');
              restartAllQuiz();
            }}
          />

          {loadingUnit ? (
            <div style={{ padding: 60, textAlign: 'center', color: '#78716c', fontSize: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 28,
                height: 28,
                border: '3px solid #e7e5e4',
                borderTop: '3px solid #c53d32',
                borderRadius: '50%',
                animation: 'kanjiSpin 0.8s linear infinite'
              }} />
              <span>Đang nạp ngữ pháp bài học...</span>
            </div>
          ) : (
            <>
              {savedCards.error && (
                <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {savedCards.error}
                </div>
              )}

              {/* CHẾ ĐỘ 0: DANH SÁCH MẪU CÂU NGỮ PHÁP (6 THÀNH PHẦN HOÀN CHỈNH) */}
              {currentMode === 'list' && (
                <GrammarListView
                  filteredList={filteredList}
                  searchTerm={searchTerm}
                  expandedItemId={expandedItemId}
                  onSearchChange={setSearchTerm}
                  onToggleExpand={itemId => setExpandedItemId(prev => (prev === itemId ? null : itemId))}
                  onSpeakJapanese={speakJapanese}
                  savedMap={savedCards.savedMap}
                  busyIds={savedCards.busyIds}
                  onToggleSave={handleToggleSaveGrammar}
                />
              )}

              {/* CHẾ ĐỘ 1: DẠNG 1 - ÔN TẬP (Thẻ lật Flashcard 3D) */}
              {currentMode === 'flip' && (
                <GrammarFlipView
                  studyContainerRef={studyContainerRef}
                  isFullscreen={isFullscreen}
                  flipFinished={flipFinished}
                  flipActiveIndex={flipActiveIndex}
                  flipStudyList={flipStudyList}
                  unitGrammarCount={unitGrammarList.length}
                  isShuffle={isShuffle}
                  masteredCount={masteredIds.size}
                  learningCount={learningIds.size}
                  slideDirection={slideDirection}
                  isFlipped={isFlipped}
                  dragX={dragX}
                  isDragging={isDragging}
                  onToggleFullscreen={toggleFullscreen}
                  onSetShuffle={handleSetShuffle}
                  onReshuffle={handleReshuffleCurrent}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  onMarkFlipResult={handleMarkFlipResult}
                  onRestartUnlearned={restartUnlearnedFlip}
                  onRestartAll={restartAllFlip}
                  onSpeakJapanese={speakJapanese}
                  savedMap={savedCards.savedMap}
                  busyIds={savedCards.busyIds}
                  onToggleSave={handleToggleSaveGrammar}
                />
              )}

              {/* CHẾ ĐỘ 2: DẠNG 2 - LUYỆN GHI NHỚ (Nhìn câu ví dụ chọn mẫu ngữ pháp) */}
              {currentMode === 'quiz' && (
                <GrammarQuizView
                  quizFinished={quizFinished}
                  currentQuestion={currentQuestion}
                  quizActiveIndex={quizActiveIndex}
                  quizQuestionsCount={quizQuestions.length}
                  unitGrammarCount={unitGrammarList.length}
                  isShuffle={isShuffle}
                  quizCorrectCount={quizCorrectCount}
                  wrongOrSkippedCount={quizWrongQuestions.length + quizSkippedQuestions.length}
                  slideDirection={slideDirection}
                  quizSelectedOptionIndex={quizSelectedOptionIndex}
                  quizAnswerChecked={quizAnswerChecked}
                  quizIsCorrect={quizIsCorrect}
                  quizIsSkipped={quizIsSkipped}
                  onSetShuffle={handleSetShuffle}
                  onReshuffle={handleReshuffleCurrent}
                  onSpeakJapanese={speakJapanese}
                  onSelectOption={handleSelectQuizOption}
                  onSkipCard={handleSkipQuizCard}
                  onNextQuestion={handleNextQuizQuestion}
                  onRestartWrongOrSkipped={restartWrongOrSkippedQuiz}
                  onRestartAll={restartAllQuiz}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
