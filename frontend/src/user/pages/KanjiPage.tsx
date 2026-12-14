import React from 'react';
import { KANJI_PAGE_CSS } from './kanji/kanjiStyles';
import { KanjiHeader } from './kanji/KanjiHeader';
import { KanjiListView } from './kanji/KanjiListView';
import { KanjiFlipView } from './kanji/KanjiFlipView';
import { KanjiQuizView } from './kanji/KanjiQuizView';
import { useKanjiStudy } from './kanji/useKanjiStudy';

export const KanjiPage: React.FC = () => {
  const {
    selectedLevel,
    levelKanjiList,
    loadingLevel,
    searchTerm,
    selectedKanji,
    setSelectedKanji,
    currentMode,
    setCurrentMode,
    studyScope,
    slideDirection,
    isShuffle,
    isFullscreen,
    studyContainerRef,
    filteredList,
    totalPages,
    activePage,
    currentPageItems,
    activeStudyPool,
    flip,
    quiz,
    speakJapanese,
    handleSelectLevel,
    handleSearchChange,
    handlePageChange,
    handleChangeFlipScope,
    handleChangeQuizScope,
    handleSetShuffle,
    handleReshuffleCurrent,
    toggleFullscreen
  } = useKanjiStudy();

  return (
    <div className="kizuna-kanji-page" style={{
      maxWidth: 1040,
      margin: '0 auto',
      padding: '0 12px 64px 12px',
      fontFamily: '"Noto Sans JP", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      boxSizing: 'border-box'
    }}>
      <style>{KANJI_PAGE_CSS}</style>

      {/* 1. HEADER CHỮ HÁN PHONG CÁCH NHẬT BẢN HIỆN ĐẠI (和の美学) */}
      <KanjiHeader
        selectedLevel={selectedLevel}
        levelCount={levelKanjiList.length}
        currentMode={currentMode}
        studyPoolCount={studyScope === 'page' ? currentPageItems.length : filteredList.length}
        onSelectLevel={handleSelectLevel}
        onSelectListMode={() => setCurrentMode('list')}
        onSelectFlipMode={() => {
          setCurrentMode('flip');
          flip.initFlipMode();
        }}
        onSelectQuizMode={() => {
          setCurrentMode('quiz');
          quiz.initQuizMode();
        }}
      />

      {loadingLevel ? (
        <div style={{ padding: '80px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 32,
            height: 32,
            border: '3px solid #e5e0d8',
            borderTopColor: '#c53d32',
            borderRadius: '50%',
            animation: 'kanjiSpin 0.8s linear infinite'
          }} />
          <div style={{ color: '#78716c', fontSize: 14, fontWeight: 600 }}>
            Đang nạp danh mục chữ Hán cấp độ {selectedLevel}...
          </div>
        </div>
      ) : (
        <>
          {/* CHẾ ĐỘ 0: DANH SÁCH CHỮ HÁN THEO PHÂN TRANG (40 CHỮ / TRANG) */}
          {currentMode === 'list' && (
            <KanjiListView
              searchTerm={searchTerm}
              onSearchChange={handleSearchChange}
              activePage={activePage}
              totalPages={totalPages}
              filteredCount={filteredList.length}
              currentPageItems={currentPageItems}
              selectedKanji={selectedKanji}
              selectedLevel={selectedLevel}
              onPageChange={handlePageChange}
              onSelectKanji={setSelectedKanji}
              onSpeak={speakJapanese}
            />
          )}

          {/* CHẾ ĐỘ 1: DẠNG 1 - ÔN TẬP (Flashcard Lật 3D SRS) */}
          {currentMode === 'flip' && (
            <KanjiFlipView
              studyContainerRef={studyContainerRef}
              isFullscreen={isFullscreen}
              studyScope={studyScope}
              selectedLevel={selectedLevel}
              currentPageCount={currentPageItems.length}
              filteredCount={filteredList.length}
              activeStudyPoolCount={activeStudyPool.length}
              flipStudyList={flip.flipStudyList}
              flipActiveIndex={flip.flipActiveIndex}
              flipFinished={flip.flipFinished}
              isShuffle={isShuffle}
              masteredCount={flip.masteredIds.size}
              learningCount={flip.learningIds.size}
              slideDirection={slideDirection}
              isDragging={flip.isDragging}
              dragX={flip.dragX}
              isFlipped={flip.isFlipped}
              onChangeScope={handleChangeFlipScope}
              onToggleFullscreen={toggleFullscreen}
              onSetShuffle={(shuffle) => handleSetShuffle(shuffle)}
              onReshuffleCurrent={handleReshuffleCurrent}
              onPointerDown={flip.handlePointerDown}
              onPointerMove={flip.handlePointerMove}
              onPointerUp={flip.handlePointerUp}
              onPointerCancel={flip.handlePointerCancel}
              onMarkFlipResult={flip.handleMarkFlipResult}
              onRestartUnlearned={flip.restartUnlearnedFlip}
              onRestartAll={flip.restartAllFlip}
              onSpeak={speakJapanese}
            />
          )}

          {/* CHẾ ĐỘ 2: DẠNG 2 - LUYỆN GHI NHỚ (Nhìn Âm Hán Việt & Nghĩa chọn Chữ Hán) */}
          {currentMode === 'quiz' && (
            <KanjiQuizView
              studyScope={studyScope}
              selectedLevel={selectedLevel}
              currentPageCount={currentPageItems.length}
              filteredCount={filteredList.length}
              quizQuestions={quiz.quizQuestions}
              quizActiveIndex={quiz.quizActiveIndex}
              quizSelectedOptionIndex={quiz.quizSelectedOptionIndex}
              quizAnswerChecked={quiz.quizAnswerChecked}
              quizIsCorrect={quiz.quizIsCorrect}
              quizIsSkipped={quiz.quizIsSkipped}
              quizCorrectCount={quiz.quizCorrectCount}
              wrongOrSkippedCount={quiz.quizWrongQuestions.length + quiz.quizSkippedQuestions.length}
              quizFinished={quiz.quizFinished}
              isShuffle={isShuffle}
              slideDirection={slideDirection}
              onChangeScope={handleChangeQuizScope}
              onSetShuffle={(shuffle) => handleSetShuffle(shuffle)}
              onReshuffleCurrent={handleReshuffleCurrent}
              onSelectOption={quiz.handleSelectQuizOption}
              onSkipCard={quiz.handleSkipQuizCard}
              onNextQuestion={quiz.handleNextQuizQuestion}
              onRestartWrongOrSkipped={quiz.restartWrongOrSkippedQuiz}
              onRestartAll={quiz.restartAllQuiz}
              onSpeak={speakJapanese}
            />
          )}
        </>
      )}
    </div>
  );
};
