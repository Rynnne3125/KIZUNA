package com.kizuna.repository;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.cloud.firestore.Firestore;
import com.kizuna.model.*;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.io.File;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Repository
public class CurriculumRepository {

    private static final Logger logger = LoggerFactory.getLogger(CurriculumRepository.class);

    private final ObjectMapper objectMapper;
    private final Firestore firestore;

    private final Map<String, Stage> stagesMap = new ConcurrentHashMap<>();
    private final Map<String, Milestone> milestonesMap = new ConcurrentHashMap<>();
    private final Map<String, MilestoneQuest> questsMap = new ConcurrentHashMap<>();
    private final Map<String, VocabularyItem> vocabularyMap = new ConcurrentHashMap<>();
    private final Map<String, KanjiItem> kanjiMap = new ConcurrentHashMap<>();
    private final Map<String, GrammarItem> grammarMap = new ConcurrentHashMap<>();
    private final Map<String, JlptExam> examsMap = new ConcurrentHashMap<>();
    private final Map<String, List<Map<String, Object>>> examQuestionSetsMap = new ConcurrentHashMap<>();
    private final Set<String> loadedExamLevelFiles = ConcurrentHashMap.newKeySet();

    public CurriculumRepository(ObjectMapper objectMapper, @Autowired(required = false) Firestore firestore) {
        this.objectMapper = objectMapper;
        this.firestore = firestore;
    }

    @PostConstruct
    public void init() {
        loadSeedData();
        loadExamCatalogFromDisk();
    }

    private void loadSeedData() {
        String[] potentialPaths = {
                "docs/KIZUNA_NEJ_SEED_DATA.json",
                "../docs/KIZUNA_NEJ_SEED_DATA.json",
                "d:/Documents/KIZUNA/docs/KIZUNA_NEJ_SEED_DATA.json"
        };

        File file = null;
        for (String path : potentialPaths) {
            File f = new File(path);
            if (f.exists() && f.isFile()) {
                file = f;
                break;
            }
        }

        if (file == null) {
            logger.warn("Master seed file KIZUNA_NEJ_SEED_DATA.json not found in search paths. Initializing with empty curriculum.");
            return;
        }

        try {
            logger.info("Loading master curriculum from: {}", file.getAbsolutePath());
            JsonNode root = objectMapper.readTree(file);

            // 1. Stages
            if (root.has("stages")) {
                for (JsonNode node : root.get("stages")) {
                    Stage stage = new Stage();
                    stage.setId(node.path("id").asText());
                    stage.setTitle(node.path("title").asText());
                    stage.setOrderIndex(node.path("orderIndex").asInt());
                    stage.setDescription(node.path("description").asText());
                    if (node.has("colorGradient") && node.get("colorGradient").isArray() && node.get("colorGradient").size() > 0) {
                        stage.setThemeColor(node.get("colorGradient").get(0).asText());
                        stage.setColorGradient(objectMapper.convertValue(node.get("colorGradient"), new TypeReference<>() {}));
                    } else {
                        stage.setThemeColor("#DC2626");
                    }
                    stage.setJlptLevel(node.path("jlptLevel").asText(node.path("jlpt_level").asText("N5")));
                    stagesMap.put(stage.getId(), stage);
                }
                logger.info("Loaded {} stages into memory.", stagesMap.size());
            }

            // 2. Milestones
            if (root.has("milestones")) {
                for (JsonNode node : root.get("milestones")) {
                    Milestone milestone = new Milestone();
                    milestone.setId(node.path("id").asText());
                    milestone.setStageId(node.path("stageId").asText());
                    milestone.setTitle(node.path("title").asText());
                    milestone.setNejUnit(node.path("nejUnit").asText());
                    milestone.setOrderIndex(node.path("orderIndex").asInt());
                    milestone.setCommunicationContext(node.path("communicationContext").asText());
                    milestone.setXpReward(node.path("xpReward").asInt(50));
                    milestone.setActivePointsReward(node.path("activePointsReward").asInt(70));
                    milestone.setPrerequisiteMilestoneId(node.path("prerequisiteMilestoneId").asText(null));
                    milestone.setActive(node.path("isActive").asBoolean(true));
                    milestonesMap.put(milestone.getId(), milestone);
                }
                logger.info("Loaded {} milestones into memory.", milestonesMap.size());
            }

            // 3. Milestone Quests
            if (root.has("milestone_quests")) {
                for (JsonNode node : root.get("milestone_quests")) {
                    MilestoneQuest quest = new MilestoneQuest();
                    quest.setId(node.path("id").asText());
                    quest.setMilestoneId(node.path("milestoneId").asText());
                    quest.setStepIndex(node.path("stepIndex").asInt());
                    quest.setQuestType(node.path("questType").asText());
                    quest.setTitle(node.path("title").asText());
                    quest.setDescription(node.path("description").asText());
                    quest.setXpReward(node.path("xpReward").asInt(50));
                    quest.setActivePointsReward(node.path("activePointsReward").asInt(25));

                    // Store other fields into additionalData
                    Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
                    while (fields.hasNext()) {
                        Map.Entry<String, JsonNode> entry = fields.next();
                        if (!List.of("id", "milestoneId", "stepIndex", "questType", "title", "description", "xpReward", "activePointsReward",
                                "srsCardIds", "srsCards", "quizQuestions", "scrambleSentences", "roleplayDialogues").contains(entry.getKey())) {
                            quest.setAdditionalData(entry.getKey(), objectMapper.convertValue(entry.getValue(), Object.class));
                        }
                    }
                    if (node.has("srsCardIds") && node.get("srsCardIds").isArray()) {
                        quest.setSrsCardIds(objectMapper.convertValue(node.get("srsCardIds"), new TypeReference<>() {}));
                    }
                    if (node.has("srsCards") && node.get("srsCards").isArray()) {
                        quest.setSrsCards(objectMapper.convertValue(node.get("srsCards"), new TypeReference<>() {}));
                    }
                    if (node.has("quizQuestions") && node.get("quizQuestions").isArray()) {
                        quest.setQuizQuestions(objectMapper.convertValue(node.get("quizQuestions"), new TypeReference<>() {}));
                    }
                    if (node.has("scrambleSentences") && node.get("scrambleSentences").isArray()) {
                        quest.setScrambleSentences(objectMapper.convertValue(node.get("scrambleSentences"), new TypeReference<>() {}));
                    }
                    if (node.has("roleplayDialogues") && node.get("roleplayDialogues").isArray()) {
                        quest.setRoleplayDialogues(objectMapper.convertValue(node.get("roleplayDialogues"), new TypeReference<>() {}));
                    }
                    questsMap.put(quest.getId(), quest);
                }
                logger.info("Loaded {} quests into memory.", questsMap.size());
            }

            // 4. Vocabulary
            if (root.has("vocabulary_items")) {
                for (JsonNode node : root.get("vocabulary_items")) {
                    VocabularyItem vocab = new VocabularyItem();
                    vocab.setId(node.path("id").asText());
                    vocab.setMilestoneId(node.path("milestoneId").asText());
                    vocab.setTerm(node.path("term").asText());
                    vocab.setReading(node.path("reading").asText());
                    vocab.setSinoVietnamese(node.path("sinoVietnamese").asText());
                    vocab.setVietnameseMeaning(node.path("vietnameseMeaning").asText());
                    vocab.setWordType(node.path("wordType").asText());
                    vocab.setExampleSentenceJp(node.path("exampleSentenceJp").asText());
                    vocab.setExampleSentenceVi(node.path("exampleSentenceVi").asText());
                    vocab.setNejSource(node.path("nejSource").asText());
                    vocab.setLevel(node.path("level").asText(node.path("jlptLevel").asText("N5")));
                    vocabularyMap.put(vocab.getId(), vocab);
                }
                logger.info("Loaded {} vocabulary items into memory.", vocabularyMap.size());
            }

            // 5. Kanji
            if (root.has("kanji_dictionary")) {
                for (JsonNode node : root.get("kanji_dictionary")) {
                    KanjiItem kanji = new KanjiItem();
                    kanji.setId(node.path("id").asText());
                    kanji.setMilestoneId(node.path("milestoneId").asText());
                    kanji.setKanjiNumber(node.path("kanjiNumber").asInt());
                    kanji.setKanji(node.path("kanji").asText());
                    kanji.setStrokeCount(node.path("strokeCount").asInt());
                    kanji.setRadicals(node.path("radicals").asText());
                    kanji.setOnyomi(node.path("onyomi").asText());
                    kanji.setKunyomi(node.path("kunyomi").asText());
                    kanji.setSinoVietnamese(node.path("sinoVietnamese").asText());
                    kanji.setVietnameseMeaning(node.path("vietnameseMeaning").asText());
                    kanji.setMnemonicStory(node.path("mnemonicStory").asText());
                    kanji.setLevel(node.path("level").asText(node.path("jlptLevel").asText("N5")));
                    if (node.has("exampleCompounds") && node.get("exampleCompounds").isArray()) {
                        kanji.setExampleCompounds(objectMapper.convertValue(node.get("exampleCompounds"), new TypeReference<>() {}));
                    }
                    kanjiMap.put(kanji.getId(), kanji);
                }
                logger.info("Loaded {} kanji items into memory.", kanjiMap.size());
            }

            // 6. Grammar
            if (root.has("grammar_items")) {
                for (JsonNode node : root.get("grammar_items")) {
                    GrammarItem grammar = new GrammarItem();
                    grammar.setId(node.path("id").asText());
                    grammar.setMilestoneId(node.path("milestoneId").asText());
                    grammar.setPattern(node.path("pattern").asText());
                    grammar.setTitleVi(node.path("titleVi").asText());
                    grammar.setExplanation(node.path("explanation").asText());
                    grammar.setNuanceReason(sanitizeGrammarPlaceholder(node.path("nuanceReason").asText()));
                    grammar.setMasterExampleJp(node.path("masterExampleJp").asText());
                    grammar.setMasterExampleVi(node.path("masterExampleVi").asText());
                    grammar.setLevel(node.path("level").asText(node.path("jlptLevel").asText("N5")));
                    if (node.has("scrambledTest")) {
                        grammar.setScrambledTest(objectMapper.convertValue(node.get("scrambledTest"), new TypeReference<>() {}));
                    }
                    grammarMap.put(grammar.getId(), grammar);
                }
                logger.info("Loaded {} grammar items into memory.", grammarMap.size());
            }

        } catch (Exception e) {
            logger.error("Error loading seed data into memory: {}", e.getMessage(), e);
        }
    }

    // --- STAGES ---
    public List<Stage> getAllStages() {
        return stagesMap.values().stream()
                .sorted(Comparator.comparingInt(Stage::getOrderIndex))
                .collect(Collectors.toList());
    }

    public Optional<Stage> getStageById(String id) {
        return Optional.ofNullable(stagesMap.get(id));
    }

    public Stage saveStage(Stage stage) {
        if (stage.getId() == null || stage.getId().isBlank()) {
            stage.setId("stage_" + System.currentTimeMillis());
        }
        stagesMap.put(stage.getId(), stage);
        syncToFirestore("stages", stage.getId(), stage);
        return stage;
    }

    public boolean deleteStage(String id) {
        Stage removed = stagesMap.remove(id);
        if (removed != null) {
            deleteFromFirestore("stages", id);
            return true;
        }
        return false;
    }

    // --- MILESTONES ---
    public List<Milestone> getAllMilestones() {
        return milestonesMap.values().stream()
                .sorted(Comparator.comparingInt(Milestone::getOrderIndex))
                .collect(Collectors.toList());
    }

    public List<Milestone> getMilestonesByStageId(String stageId) {
        return milestonesMap.values().stream()
                .filter(m -> stageId.equalsIgnoreCase(m.getStageId()))
                .sorted(Comparator.comparingInt(Milestone::getOrderIndex))
                .collect(Collectors.toList());
    }

    public Optional<Milestone> getMilestoneById(String id) {
        return Optional.ofNullable(milestonesMap.get(id));
    }

    public Milestone saveMilestone(Milestone milestone) {
        if (milestone.getId() == null || milestone.getId().isBlank()) {
            milestone.setId("milestone_" + System.currentTimeMillis());
        }
        milestonesMap.put(milestone.getId(), milestone);
        syncToFirestore("milestones", milestone.getId(), milestone);
        return milestone;
    }

    public boolean deleteMilestone(String id) {
        Milestone removed = milestonesMap.remove(id);
        if (removed != null) {
            deleteFromFirestore("milestones", id);
            return true;
        }
        return false;
    }

    // --- QUESTS ---
    public List<MilestoneQuest> getQuestsByMilestoneId(String milestoneId) {
        return questsMap.values().stream()
                .filter(q -> milestoneId.equalsIgnoreCase(q.getMilestoneId()))
                .sorted(Comparator.comparingInt(MilestoneQuest::getStepIndex))
                .collect(Collectors.toList());
    }

    public Optional<MilestoneQuest> getQuestById(String id) {
        return Optional.ofNullable(questsMap.get(id));
    }

    public Optional<MilestoneQuest> getQuestByMilestoneAndIndex(String milestoneId, int stepIndex) {
        return questsMap.values().stream()
                .filter(q -> milestoneId.equalsIgnoreCase(q.getMilestoneId()) && q.getStepIndex() == stepIndex)
                .findFirst();
    }

    public MilestoneQuest saveQuest(MilestoneQuest quest) {
        if (quest.getId() == null || quest.getId().isBlank()) {
            quest.setId("quest_" + System.currentTimeMillis());
        }
        questsMap.put(quest.getId(), quest);
        syncToFirestore("milestone_quests", quest.getId(), quest);
        return quest;
    }

    public boolean deleteQuest(String id) {
        MilestoneQuest removed = questsMap.remove(id);
        deleteFromFirestore("milestone_quests", id);
        return removed != null;
    }

    // --- VOCABULARY ---
    public List<VocabularyItem> getVocabularyByMilestoneId(String milestoneId) {
        return vocabularyMap.values().stream()
                .filter(v -> milestoneId.equalsIgnoreCase(v.getMilestoneId()))
                .collect(Collectors.toList());
    }

    public List<VocabularyItem> getAllVocabulary() {
        return new ArrayList<>(vocabularyMap.values());
    }

    public Optional<VocabularyItem> getVocabularyById(String id) {
        return Optional.ofNullable(vocabularyMap.get(id));
    }

    public VocabularyItem saveVocabulary(VocabularyItem item) {
        if (item.getId() == null || item.getId().isBlank()) {
            item.setId("vocab_" + System.currentTimeMillis());
        }
        vocabularyMap.put(item.getId(), item);
        syncToFirestore("vocabulary_items", item.getId(), item);
        return item;
    }

    public boolean deleteVocabulary(String id) {
        VocabularyItem removed = vocabularyMap.remove(id);
        if (removed != null) {
            deleteFromFirestore("vocabulary_items", id);
            return true;
        }
        return false;
    }

    // --- KANJI ---
    public List<KanjiItem> getKanjiByMilestoneId(String milestoneId) {
        return kanjiMap.values().stream()
                .filter(k -> milestoneId.equalsIgnoreCase(k.getMilestoneId()))
                .sorted(Comparator.comparingInt(KanjiItem::getKanjiNumber))
                .collect(Collectors.toList());
    }

    public List<KanjiItem> getAllKanji() {
        return kanjiMap.values().stream()
                .sorted(Comparator.comparingInt(KanjiItem::getKanjiNumber))
                .collect(Collectors.toList());
    }

    public Optional<KanjiItem> getKanjiById(String id) {
        return Optional.ofNullable(kanjiMap.get(id));
    }

    public KanjiItem saveKanji(KanjiItem item) {
        if (item.getId() == null || item.getId().isBlank()) {
            item.setId("kanji_" + System.currentTimeMillis());
        }
        kanjiMap.put(item.getId(), item);
        syncToFirestore("kanji_dictionary", item.getId(), item);
        return item;
    }

    public boolean deleteKanji(String id) {
        KanjiItem removed = kanjiMap.remove(id);
        if (removed != null) {
            deleteFromFirestore("kanji_dictionary", id);
            return true;
        }
        return false;
    }

    // --- GRAMMAR ---
    public List<GrammarItem> getAllGrammar() {
        return new ArrayList<>(grammarMap.values());
    }

    public List<GrammarItem> getGrammarByMilestoneId(String milestoneId) {
        return grammarMap.values().stream()
                .filter(g -> milestoneId.equalsIgnoreCase(g.getMilestoneId()))
                .collect(Collectors.toList());
    }

    public Optional<GrammarItem> getGrammarById(String id) {
        return Optional.ofNullable(grammarMap.get(id));
    }

    public GrammarItem saveGrammar(GrammarItem item) {
        if (item.getId() == null || item.getId().isBlank()) {
            item.setId("gram_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 4));
        }
        item.setNuanceReason(sanitizeGrammarPlaceholder(item.getNuanceReason()));
        grammarMap.put(item.getId(), item);
        syncToFirestore("grammar_items", item.getId(), item);
        return item;
    }

    private static String sanitizeGrammarPlaceholder(String raw) {
        if (raw == null || raw.isBlank()) return "";
        if (!raw.contains("[INFO]")) return raw.trim();
        String[] parts = raw.split("\\|");
        List<String> cleaned = new ArrayList<>();
        for (String p : parts) {
            String stripped = p.replace("[INFO]", "").trim();
            if (!stripped.isEmpty()) {
                cleaned.add(stripped);
            }
        }
        return String.join(" | ", cleaned);
    }

    public boolean deleteGrammar(String id) {
        GrammarItem removed = grammarMap.remove(id);
        if (removed != null) {
            deleteFromFirestore("grammar_items", id);
            return true;
        }
        return false;
    }

    // --- EXAMS ---
    private File findExamsDir() {
        String[] potentialDirs = {
                "docs/exams",
                "../docs/exams",
                "d:/0baitapdanentang/KIZUNA/docs/exams"
        };
        for (String dirPath : potentialDirs) {
            File dir = new File(dirPath);
            if (dir.exists() && dir.isDirectory()) {
                return dir;
            }
        }
        return null;
    }

    private void loadExamCatalogFromDisk() {
        File examsDir = findExamsDir();
        if (examsDir == null) return;
        File summaryFile = new File(examsDir, "onjlpt_exams_summary.json");
        if (!summaryFile.exists() || !summaryFile.isFile()) return;
        try {
            JsonNode root = objectMapper.readTree(summaryFile);
            JsonNode examsNode = root.path("exams");
            if (!examsNode.isArray()) return;
            for (JsonNode node : examsNode) {
                String id = node.path("id").asText("").trim();
                if (id.isEmpty()) continue;
                JlptExam exam = new JlptExam();
                exam.setId(id);
                String label = node.path("label").asText(id).replaceAll("(?i)\\s*Thi\\s*thử\\s*", " ").replaceAll("\\s{2,}", " ").trim();
                String level = node.path("level").asText("N5").toUpperCase();
                exam.setLabel(label);
                exam.setTitle(label);
                exam.setLevel(level);
                exam.setType("jlpt-" + level.toLowerCase());
                exam.setYear(node.path("year").asInt(0));
                exam.setMonth(node.path("month").asInt(0));
                exam.setDurationMinutes(node.path("durationMinutes").asInt(105));
                int qCount = node.path("questions").asInt(0);
                exam.setTotalQuestions(qCount);
                exam.setQuestionCount(qCount);
                exam.setActualQuestionCount(qCount);
                exam.setExplanationCount(node.path("explanations").asInt(0));
                exam.setQuestionSetCount(node.path("questionSets").asInt(0));
                examsMap.putIfAbsent(id, exam);
            }
            logger.info("Loaded {} JLPT exam catalog summaries from {}", examsMap.size(), summaryFile.getAbsolutePath());
        } catch (Exception e) {
            logger.warn("Could not load JLPT exam catalog summary: {}", e.getMessage());
        }
    }

    private void loadExamLevelFileFromDisk(String levelHint) {
        File examsDir = findExamsDir();
        if (examsDir == null) return;
        List<String> levelsToTry = new ArrayList<>();
        if (levelHint != null && !levelHint.isBlank()) {
            levelsToTry.add(levelHint.trim().toLowerCase());
        }
        for (String lvl : List.of("n5", "n4", "n3", "n2", "n1")) {
            if (!levelsToTry.contains(lvl)) levelsToTry.add(lvl);
        }
        for (String lvl : levelsToTry) {
            if (loadedExamLevelFiles.contains(lvl)) continue;
            File levelFile = new File(examsDir, "jlpt_" + lvl + ".json");
            if (!levelFile.exists() || !levelFile.isFile()) {
                loadedExamLevelFiles.add(lvl);
                continue;
            }
            try {
                JsonNode root = objectMapper.readTree(levelFile);
                JsonNode examsNode = root.path("exams");
                if (examsNode.isArray()) {
                    for (JsonNode examNode : examsNode) {
                        String examId = examNode.path("id").asText("").trim();
                        if (examId.isEmpty()) continue;
                        JsonNode setsNode = examNode.path("questionSets");
                        if (setsNode.isArray() && setsNode.size() > 0) {
                            List<Map<String, Object>> sets = objectMapper.convertValue(
                                    setsNode, new TypeReference<List<Map<String, Object>>>() {}
                            );
                            examQuestionSetsMap.putIfAbsent(examId, sets);
                        }
                        JlptExam existing = examsMap.get(examId);
                        if (existing == null) {
                            JlptExam summary = objectMapper.convertValue(examNode, JlptExam.class);
                            summary.setQuestionSets(null);
                            examsMap.put(examId, summary);
                        } else if ((existing.getAudioUrl() == null || existing.getAudioUrl().isBlank())
                                && examNode.hasNonNull("audioUrl")) {
                            existing.setAudioUrl(examNode.path("audioUrl").asText(""));
                        }
                    }
                }
                loadedExamLevelFiles.add(lvl);
                logger.info("Lazy-loaded full JLPT {} exam details from {}", lvl.toUpperCase(), levelFile.getName());
                // If we already resolved the requested level, stop loading other levels eagerly
                if (levelHint != null && lvl.equalsIgnoreCase(levelHint.trim())) {
                    break;
                }
            } catch (Exception e) {
                logger.warn("Failed to load exam level file {}: {}", levelFile.getName(), e.getMessage());
            }
        }
    }

    private JlptExam copySummary(JlptExam src) {
        JlptExam copy = new JlptExam();
        copy.setId(src.getId());
        copy.setLabel(src.getLabel());
        copy.setTitle(src.getTitle());
        copy.setLevel(src.getLevel());
        copy.setType(src.getType());
        copy.setDurationMinutes(src.getDurationMinutes());
        copy.setTotalQuestions(src.getTotalQuestions());
        copy.setQuestionCount(src.getQuestionCount());
        copy.setActualQuestionCount(src.getActualQuestionCount());
        copy.setYear(src.getYear());
        copy.setMonth(src.getMonth());
        copy.setAudioUrl(src.getAudioUrl());
        copy.setExplanationCount(src.getExplanationCount());
        copy.setQuestionSetCount(src.getQuestionSetCount());
        copy.setUpdatedAt(src.getUpdatedAt());
        return copy;
    }

    public List<JlptExam> getAllExams() {
        if (examsMap.isEmpty() && firestore != null) {
            try {
                var docs = firestore.collection("jlpt_exam_catalog").limit(200).get().get(2, java.util.concurrent.TimeUnit.SECONDS).getDocuments();
                for (var doc : docs) {
                    JlptExam exam = doc.toObject(JlptExam.class);
                    if (exam != null) {
                        if (exam.getId() == null || exam.getId().isBlank()) exam.setId(doc.getId());
                        exam.setQuestionSets(null);
                        examsMap.putIfAbsent(exam.getId(), exam);
                    }
                }
            } catch (Exception e) {
                logger.debug("Firestore exams load skipped: {}", e.getMessage());
            }
        }
        return examsMap.values().stream()
                .map(this::copySummary)
                .sorted(Comparator
                        .comparing((JlptExam e) -> e.getYear(), Comparator.reverseOrder())
                        .thenComparing(JlptExam::getMonth, Comparator.reverseOrder())
                        .thenComparing(e -> e.getLabel() != null ? e.getLabel() : ""))
                .collect(Collectors.toList());
    }

    public Optional<JlptExam> getExamById(String id) {
        JlptExam cached = examsMap.get(id);
        List<Map<String, Object>> sets = examQuestionSetsMap.get(id);

        if ((sets == null || sets.isEmpty()) && firestore != null) {
            try {
                var detailSnap = firestore.collection("jlpt_exams")
                        .document(id)
                        .get()
                        .get(3, java.util.concurrent.TimeUnit.SECONDS);
                if (detailSnap.exists()) {
                    JlptExam full = detailSnap.toObject(JlptExam.class);
                    if (full != null) {
                        if (full.getId() == null || full.getId().isBlank()) full.setId(detailSnap.getId());
                        if (cached != null) {
                            if (full.getLabel() == null || full.getLabel().isBlank()) full.setLabel(cached.getLabel());
                            if (full.getLevel() == null || full.getLevel().isBlank()) full.setLevel(cached.getLevel());
                            if (full.getDurationMinutes() <= 0) full.setDurationMinutes(cached.getDurationMinutes());
                        }
                        recomputeExamMetrics(full);
                        if (full.getQuestionSets() != null && !full.getQuestionSets().isEmpty()) {
                            examQuestionSetsMap.put(full.getId(), full.getQuestionSets());
                        }
                        examsMap.put(full.getId(), copySummary(full));
                        return Optional.of(full);
                    }
                }
            } catch (Exception e) {
                logger.debug("Firestore exam detail load skipped for {}: {}", id, e.getMessage());
            }
        }

        if (sets == null || sets.isEmpty()) {
            String levelHint = cached != null ? cached.getLevel() : inferLevelFromExamId(id);
            loadExamLevelFileFromDisk(levelHint);
            cached = examsMap.get(id);
            sets = examQuestionSetsMap.get(id);
        }

        if (cached == null) {
            return Optional.empty();
        }
        JlptExam full = copySummary(cached);
        if (sets != null && !sets.isEmpty()) {
            full.setQuestionSets(sets);
            recomputeExamMetrics(full);
        }
        return Optional.of(full);
    }

    private String inferLevelFromExamId(String id) {
        if (id == null) return null;
        String lower = id.toLowerCase();
        for (String lvl : List.of("n5", "n4", "n3", "n2", "n1")) {
            if (lower.contains("_" + lvl + "_") || lower.contains("-" + lvl + "-")) {
                return lvl;
            }
        }
        return null;
    }

    public JlptExam saveExam(JlptExam exam) {
        if (exam.getId() == null || exam.getId().isBlank()) {
            exam.setId("ex_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 4));
        }
        recomputeExamMetrics(exam);
        if (exam.getQuestionSets() != null && !exam.getQuestionSets().isEmpty()) {
            examQuestionSetsMap.put(exam.getId(), exam.getQuestionSets());
        }
        examsMap.put(exam.getId(), copySummary(exam));

        // Keep jlpt_exam_catalog lightweight (summary metadata without nested questionSets)
        Map<String, Object> catalogDoc = new LinkedHashMap<>();
        catalogDoc.put("id", exam.getId());
        catalogDoc.put("label", exam.getLabel());
        catalogDoc.put("title", exam.getTitle());
        catalogDoc.put("level", exam.getLevel());
        catalogDoc.put("type", exam.getType());
        catalogDoc.put("durationMinutes", exam.getDurationMinutes());
        catalogDoc.put("totalQuestions", exam.getTotalQuestions());
        catalogDoc.put("questionCount", exam.getQuestionCount());
        catalogDoc.put("actualQuestionCount", exam.getActualQuestionCount());
        catalogDoc.put("year", exam.getYear());
        catalogDoc.put("month", exam.getMonth());
        catalogDoc.put("audioUrl", exam.getAudioUrl() != null ? exam.getAudioUrl() : "");
        catalogDoc.put("explanationCount", exam.getExplanationCount());
        catalogDoc.put("questionSetCount", exam.getQuestionSetCount());
        catalogDoc.put("updatedAt", exam.getUpdatedAt() != null ? exam.getUpdatedAt() : java.time.Instant.now().toString());
        syncToFirestore("jlpt_exam_catalog", exam.getId(), catalogDoc);

        if (exam.getQuestionSets() != null && !exam.getQuestionSets().isEmpty()) {
            syncToFirestore("jlpt_exams", exam.getId(), exam);
        }
        return exam;
    }

    @SuppressWarnings("unchecked")
    private void recomputeExamMetrics(JlptExam exam) {
        List<Map<String, Object>> sets = exam.getQuestionSets();
        if (sets == null || sets.isEmpty()) return;
        int totalQ = 0;
        int expCount = 0;
        for (Map<String, Object> set : sets) {
            if (set == null) continue;
            Object rawQuestions = set.get("questions");
            if (rawQuestions instanceof List<?> qList) {
                totalQ += qList.size();
                set.put("questionCount", qList.size());
                for (Object qObj : qList) {
                    if (qObj instanceof Map<?, ?> qMap) {
                        Object exp = qMap.get("explanation");
                        if (exp != null && !String.valueOf(exp).trim().isEmpty()) {
                            expCount++;
                        }
                    }
                }
            }
        }
        exam.setQuestionSetCount(sets.size());
        if (totalQ > 0) {
            exam.setTotalQuestions(totalQ);
            exam.setQuestionCount(totalQ);
            exam.setActualQuestionCount(totalQ);
            exam.setExplanationCount(expCount);
        }
    }

    public boolean deleteExam(String id) {
        JlptExam removed = examsMap.remove(id);
        examQuestionSetsMap.remove(id);
        deleteFromFirestore("jlpt_exam_catalog", id);
        deleteFromFirestore("jlpt_exams", id);
        return removed != null;
    }

    // --- BULK SAVE & SEED RESTORE ---
    public List<VocabularyItem> bulkSaveVocabulary(List<VocabularyItem> items) {
        List<VocabularyItem> saved = new ArrayList<>();
        for (VocabularyItem item : items) {
            if (item == null || item.getTerm() == null || item.getTerm().isBlank()) continue;
            if (item.getId() == null || item.getId().isBlank()) {
                item.setId("vocab_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5));
            }
            saved.add(saveVocabulary(item));
        }
        return saved;
    }

    public List<KanjiItem> bulkSaveKanji(List<KanjiItem> items) {
        List<KanjiItem> saved = new ArrayList<>();
        for (KanjiItem item : items) {
            if (item == null || item.getKanji() == null || item.getKanji().isBlank()) continue;
            if (item.getId() == null || item.getId().isBlank()) {
                item.setId("kanji_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5));
            }
            saved.add(saveKanji(item));
        }
        return saved;
    }

    public List<GrammarItem> bulkSaveGrammar(List<GrammarItem> items) {
        List<GrammarItem> saved = new ArrayList<>();
        for (GrammarItem item : items) {
            if (item == null || item.getPattern() == null || item.getPattern().isBlank()) continue;
            if (item.getId() == null || item.getId().isBlank()) {
                item.setId("gram_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 5));
            }
            saved.add(saveGrammar(item));
        }
        return saved;
    }

    public synchronized Map<String, Object> restoreFromSeedData() {
        stagesMap.clear();
        milestonesMap.clear();
        questsMap.clear();
        vocabularyMap.clear();
        kanjiMap.clear();
        grammarMap.clear();
        loadSeedData();

        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("stages", stagesMap.size());
        counts.put("milestones", milestonesMap.size());
        counts.put("quests", questsMap.size());
        counts.put("vocabulary", vocabularyMap.size());
        counts.put("kanji", kanjiMap.size());
        counts.put("grammar", grammarMap.size());
        return counts;
    }

    public Map<String, Object> exportBackupSnapshot() {
        Map<String, Object> backup = new LinkedHashMap<>();
        backup.put("exportedAt", java.time.Instant.now().toString());
        backup.put("counts", Map.of(
                "stages", stagesMap.size(),
                "milestones", milestonesMap.size(),
                "quests", questsMap.size(),
                "vocabulary", vocabularyMap.size(),
                "kanji", kanjiMap.size(),
                "grammar", grammarMap.size(),
                "exams", examsMap.size()
        ));
        backup.put("stages", getAllStages());
        backup.put("milestones", getAllMilestones());
        backup.put("vocabulary_items", getAllVocabulary());
        backup.put("kanji_dictionary", getAllKanji());
        backup.put("grammar_items", getAllGrammar());
        backup.put("jlpt_exam_catalog", getAllExams());
        return backup;
    }

    // Helper to asynchronously sync to Firestore if client is active
    private void syncToFirestore(String collection, String docId, Object entity) {
        if (firestore != null) {
            try {
                firestore.collection(collection).document(docId).set(entity);
            } catch (Exception e) {
                logger.debug("Firestore sync skipped or error (non-fatal): {}", e.getMessage());
            }
        }
    }

    private void deleteFromFirestore(String collection, String docId) {
        if (firestore != null) {
            try {
                firestore.collection(collection).document(docId).delete();
            } catch (Exception e) {
                logger.debug("Firestore delete skipped or error (non-fatal): {}", e.getMessage());
            }
        }
    }
}
