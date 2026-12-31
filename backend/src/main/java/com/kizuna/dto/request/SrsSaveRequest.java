package com.kizuna.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload to bookmark a vocabulary, grammar, or kanji card into the learner's SRS review queue.
 */
public class SrsSaveRequest {

    @NotBlank(message = "itemId is required")
    @Size(max = 160, message = "itemId is too long")
    private String itemId;

    @NotBlank(message = "itemType is required")
    private String itemType; // VOCABULARY, GRAMMAR, KANJI

    // Optional origin tag: SAVED (default), UNLEARNED, KNOWLEDGE_GRAPH, IMMERSION
    @Size(max = 40)
    private String source;

    @Size(max = 200)
    private String title;

    @Size(max = 240)
    private String subtitle;

    @Size(max = 600)
    private String meaningVi;

    @Size(max = 500)
    private String exampleJp;

    @Size(max = 500)
    private String exampleVi;

    @Size(max = 16)
    private String level;

    public SrsSaveRequest() {}

    public String getItemId() { return itemId; }
    public void setItemId(String itemId) { this.itemId = itemId; }

    public String getItemType() { return itemType; }
    public void setItemType(String itemType) { this.itemType = itemType; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }

    public String getMeaningVi() { return meaningVi; }
    public void setMeaningVi(String meaningVi) { this.meaningVi = meaningVi; }

    public String getExampleJp() { return exampleJp; }
    public void setExampleJp(String exampleJp) { this.exampleJp = exampleJp; }

    public String getExampleVi() { return exampleVi; }
    public void setExampleVi(String exampleVi) { this.exampleVi = exampleVi; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }
}
