import React, { useMemo, useState } from 'react';
import { VOCAB_PAGE_CSS } from './vocab/vocabStyles';
import { useVocabStudy } from './vocab/useVocabStudy';
import { VocabPageHeader, VocabBookGrid, VocabUnitGrid } from './vocab/VocabSelectionViews';
import { VocabUnitHeader } from './vocab/VocabUnitHeader';
import { VocabListView } from './vocab/VocabListView';
import { VocabFlipView } from './vocab/VocabFlipView';
import { VocabQuizView } from './vocab/VocabQuizView';
import { VocabTypingView } from './vocab/VocabTypingView';
import { AiLessonChallengeModal } from '../components/AiLessonChallengeModal';

export const VocabPage: React.FC = () => {
  const [aiChallengeOpen, setAiChallengeOpen] = useState(false);
  const {
    selectedLevel,
    selectedBook,
    selectedUnit,
    unitVocabList,
    loadingUnit,
    searchTerm,
    setSearchTerm,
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
    flip,
    quiz,
    typing
  } = useVocabStudy();

  const challengeItems = useMemo(
    () =>
      unitVocabList.map(v => ({
        term: v.kanji || v.term,
        reading: v.reading || v.hiragana || '',
        meaning: v.vietnameseMeaning || v.meaning_vi || '',
        exampleJp: v.exampleSentenceJp || '',
        exampleVi: v.exampleSentenceVi || ''
      })),
    [unitVocabList]
  );

  return (
    <div className="kizuna-vocab-page" style={{
      maxWidth: 1040,
      margin: '0 auto',
      paddingBottom: 64,
      fontFamily: '"Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }}>
      <style>{VOCAB_PAGE_CSS}</style>

      {/* 1. HEADER MANG PHONG CÁCH NHẬT BẢN HIỆN ĐẠI (和の美学) ĐỒNG BỘ KANJI & NGỮ PHÁP */}
      <VocabPageHeader
        selectedLevel={selectedLevel}
        selectedBook={selectedBook}
        selectedUnit={selectedUnit}
        onSelectLevel={handleSelectLevel}
        onBackToBooks={handleBackToBooks}
        onBackToUnits={handleBackToUnits}
      />

      {/* 2. CHỌN BỘ SÁCH CỦA CẤP ĐỘ HIỆN TẠI (Book Cover Wabi-sabi Style) */}
      {!selectedBook && (
        <VocabBookGrid
          selectedLevel={selectedLevel}
          books={currentLevelBooks}
          onSelectBook={handleSelectBook}
        />
      )}

      {/* 3. DANH SÁCH BÀI HỌC (UNITS) PHONG CÁCH THẺ CHỈ MỤC NHẬT */}
      {selectedBook && !selectedUnit && (
        <VocabUnitGrid
          selectedBook={selectedBook}
          completedUnits={completedUnits}
          onSelectUnit={handleSelectUnit}
          onBackToBooks={handleBackToBooks}
        />
      )}

      {/* 4. KHÔNG GIAN HỌC UNIT (DANH SÁCH + 3 CHẾ ĐỘ BÀI TẬP) */}
      {selectedBook && selectedUnit && (
        <div>
          <VocabUnitHeader
            selectedBook={selectedBook}
            selectedUnit={selectedUnit}
            wordCount={unitVocabList.length}
            currentMode={currentMode}
            onBackToUnits={handleBackToUnits}
            onSelectListMode={() => setCurrentMode('list')}
            onSelectFlipMode={() => {
              setCurrentMode('flip');
              flip.restartAllFlip();
            }}
            onSelectQuizMode={() => {
              setCurrentMode('quiz');
              quiz.initQuizMode();
            }}
            onSelectTypingMode={() => {
              setCurrentMode('typing');
              typing.initTypingMode();
            }}
            onOpenAiChallenge={() => setAiChallengeOpen(true)}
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
              <span>Đang nạp từ vựng...</span>
            </div>
          ) : (
            <>
              {/* CHẾ ĐỘ 0: DANH SÁCH BẢNG TỪ VỰNG */}
              {currentMode === 'list' && (
                <VocabListView
                  filteredList={filteredList}
                  searchTerm={searchTerm}
                  onSearchTermChange={setSearchTerm}
                  onSpeakJapanese={speakJapanese}
                />
              )}

              {/* CHẾ ĐỘ 1: DẠNG 1 - ÔN TẬP (Flashcard Lật 3D SRS & Vuốt Chạm Điện Thoại) */}
              {currentMode === 'flip' && (
                <VocabFlipView
                  studyContainerRef={studyContainerRef}
                  isFullscreen={isFullscreen}
                  isShuffle={isShuffle}
                  slideDirection={slideDirection}
                  unitWordCount={unitVocabList.length}
                  flipActiveIndex={flip.flipActiveIndex}
                  isFlipped={flip.isFlipped}
                  masteredCount={flip.masteredIds.size}
                  learningCount={flip.learningIds.size}
                  flipStudyList={flip.flipStudyList}
                  flipFinished={flip.flipFinished}
                  dragX={flip.dragX}
                  isDragging={flip.isDragging}
                  onToggleFullscreen={toggleFullscreen}
                  onSetShuffle={handleSetShuffle}
                  onReshuffle={handleReshuffleCurrent}
                  onSpeakJapanese={speakJapanese}
                  onMarkFlipResult={flip.handleMarkFlipResult}
                  onRestartAllFlip={flip.restartAllFlip}
                  onRestartUnlearnedFlip={flip.restartUnlearnedFlip}
                  onPointerDown={flip.handlePointerDown}
                  onPointerMove={flip.handlePointerMove}
                  onPointerUp={flip.handlePointerUp}
                  onPointerCancel={flip.handlePointerCancel}
                />
              )}

              {/* CHẾ ĐỘ 2: DẠNG 2 - LUYỆN GHI NHỚ (Trắc nghiệm 4 đáp án chọn nghĩa từ) */}
              {currentMode === 'quiz' && (
                <VocabQuizView
                  isShuffle={isShuffle}
                  slideDirection={slideDirection}
                  unitWordCount={unitVocabList.length}
                  quizQuestions={quiz.quizQuestions}
                  quizActiveIndex={quiz.quizActiveIndex}
                  currentQuizQuestion={quiz.currentQuizQuestion}
                  quizSelectedOptionIndex={quiz.quizSelectedOptionIndex}
                  quizAnswerChecked={quiz.quizAnswerChecked}
                  quizIsCorrect={quiz.quizIsCorrect}
                  quizIsSkipped={quiz.quizIsSkipped}
                  quizWrongCount={quiz.quizWrongQuestions.length}
                  quizSkippedCount={quiz.quizSkippedQuestions.length}
                  quizCorrectCount={quiz.quizCorrectCount}
                  quizFinished={quiz.quizFinished}
                  onSetShuffle={handleSetShuffle}
                  onReshuffle={handleReshuffleCurrent}
                  onSpeakJapanese={speakJapanese}
                  onSelectQuizOption={quiz.handleSelectQuizOption}
                  onSkipQuizQuestion={quiz.handleSkipQuizQuestion}
                  onNextQuizQuestion={quiz.handleNextQuizQuestion}
                  onRestartWrongOrSkippedQuiz={quiz.restartWrongOrSkippedQuiz}
                  onRestartAllQuiz={quiz.restartAllQuiz}
                />
              )}

              {/* CHẾ ĐỘ 3: DẠNG 3 - GÕ GHI NHỚ (Nhìn chữ Hán/Từ vựng gõ cách đọc Hiragana) */}
              {currentMode === 'typing' && (
                <VocabTypingView
                  isShuffle={isShuffle}
                  slideDirection={slideDirection}
                  unitWordCount={unitVocabList.length}
                  typingStudyList={typing.typingStudyList}
                  typingActiveIndex={typing.typingActiveIndex}
                  typingInput={typing.typingInput}
                  typingAnswerChecked={typing.typingAnswerChecked}
                  typingIsCorrect={typing.typingIsCorrect}
                  typingIsSkipped={typing.typingIsSkipped}
                  typingWrongCount={typing.typingWrongItems.length}
                  typingSkippedCount={typing.typingSkippedItems.length}
                  typingCorrectCount={typing.typingCorrectCount}
                  typingFinished={typing.typingFinished}
                  onTypingInputChange={typing.setTypingInput}
                  onSetShuffle={handleSetShuffle}
                  onReshuffle={handleReshuffleCurrent}
                  onSpeakJapanese={speakJapanese}
                  onCheckTypingAnswer={typing.handleCheckTypingAnswer}
                  onSkipTypingCard={typing.handleSkipTypingCard}
                  onNextTypingQuestion={typing.handleNextTypingQuestion}
                  onRestartWrongOrSkippedTyping={typing.restartWrongOrSkippedTyping}
                  onRestartAllTyping={typing.restartAllTyping}
                />
              )}
            </>
          )}

          <AiLessonChallengeModal
            isOpen={aiChallengeOpen}
            kind="VOCAB"
            level={selectedLevel}
            bookName={selectedBook.bookName}
            unitTitle={selectedUnit.unitTitle}
            items={challengeItems}
            onClose={() => setAiChallengeOpen(false)}
            onSpeakJapanese={speakJapanese}
          />
        </div>
      )}
    </div>
  );
};
