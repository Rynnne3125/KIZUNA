package com.kizuna.nlp;

import com.atilika.kuromoji.ipadic.Token;
import com.atilika.kuromoji.ipadic.Tokenizer;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Thread-safe Japanese morphological analyzer backed by Kuromoji IPADIC (pure Java, offline).
 * Extracts surface forms, base/dictionary lemmas, part-of-speech tags, and hiragana readings
 * so whitelist checks and particle error rules handle conjugated verbs/adjectives accurately.
 */
@Component
public class JapaneseMorphAnalyzer {

    public record MorphToken(
            String surface,
            String baseForm,
            String pos,
            String posDetail,
            String conjugationForm,
            String readingHiragana
    ) {
        public boolean isParticle() {
            return "助詞".equals(pos);
        }

        public boolean isVerb() {
            return "動詞".equals(pos);
        }
    }

    private volatile Tokenizer tokenizer;

    private Tokenizer getTokenizer() {
        Tokenizer local = tokenizer;
        if (local == null) {
            synchronized (this) {
                local = tokenizer;
                if (local == null) {
                    local = new Tokenizer();
                    tokenizer = local;
                }
            }
        }
        return local;
    }

    public List<MorphToken> analyze(String text) {
        if (text == null || text.isBlank()) return List.of();
        List<Token> raw = getTokenizer().tokenize(text);
        List<MorphToken> out = new ArrayList<>(raw.size());
        for (Token t : raw) {
            String surface = t.getSurface() != null ? t.getSurface() : "";
            String base = t.getBaseForm();
            if (base == null || base.isBlank() || "*".equals(base)) {
                base = surface;
            }
            String pos = t.getPartOfSpeechLevel1() != null ? t.getPartOfSpeechLevel1() : "";
            String posDetail = t.getPartOfSpeechLevel2() != null ? t.getPartOfSpeechLevel2() : "";
            String conjForm = t.getConjugationForm() != null ? t.getConjugationForm() : "";
            String reading = t.getReading();
            out.add(new MorphToken(
                    surface,
                    base,
                    pos,
                    posDetail,
                    conjForm,
                    reading != null && !"*".equals(reading) ? katakanaToHiragana(reading) : ""
            ));
        }
        return out;
    }

    /**
     * Collects all unique dictionary lemmas and surface forms present in a Japanese sentence.
     */
    public Set<String> extractLemmaSet(String text) {
        Set<String> lemmas = new LinkedHashSet<>();
        for (MorphToken token : analyze(text)) {
            if (!token.baseForm().isBlank()) lemmas.add(token.baseForm());
            if (!token.surface().isBlank()) lemmas.add(token.surface());
        }
        return lemmas;
    }

    public boolean containsTermOrLemma(String input, String term) {
        if (input == null || term == null || term.isBlank()) return false;
        if (input.contains(term)) return true;
        Set<String> inputLemmas = extractLemmaSet(input);
        if (inputLemmas.contains(term)) return true;
        List<MorphToken> termTokens = analyze(term);
        if (termTokens.isEmpty()) return false;
        if (termTokens.size() == 1) {
            String targetBase = termTokens.get(0).baseForm();
            return !targetBase.isBlank() && inputLemmas.contains(targetBase);
        }
        return termTokens.stream()
                .filter(t -> !"助詞".equals(t.pos()) && !"記号".equals(t.pos()))
                .allMatch(t -> inputLemmas.contains(t.baseForm()));
    }

    public static String katakanaToHiragana(String input) {
        if (input == null || input.isEmpty()) return "";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            if (c >= '\u30A1' && c <= '\u30F6') {
                sb.append((char) (c - 0x60));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
