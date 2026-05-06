/**
 * Creates a stateful memory object for a single paper research session.
 *
 * @param {{ title: string|null, abstract: string|null, authors: string[]|null }} paperData
 * @param {string} scope - The researcher's stated focus or research question.
 * @param {Array<{role:string,content:string}>} [existingHistory=[]] - Prior conversation to resume.
 * @returns {Object} Memory instance with data fields and interaction methods.
 */
export function createMemory(paperData, scope, existingHistory = []) {
  const memory = {
    paperTitle:    paperData.title,
    paperAbstract: paperData.abstract,
    paperScope:    scope,
    savedPapers:   [],
    conversationHistory: [...existingHistory],
    currentTask:   null,
    userPreferences: { citationStyle: 'apa', verbosity: 'detailed' },

    appendExchange(userMsg, assistantMsg, providerName) {
      this.conversationHistory.push({ role: 'user', content: userMsg });
      this.conversationHistory.push({ role: 'assistant', content: assistantMsg, provider: providerName });
    },

    getSystemPrompt() {
      const lines = ['You are LitRelay, an expert academic research assistant.'];
      if (this.paperTitle)    lines.push(`Current paper: "${this.paperTitle}"`);
      if (this.paperAbstract) lines.push(`Abstract:\n${this.paperAbstract.slice(0, 2000)}`);
      if (this.paperScope)    lines.push(`Researcher's focus: ${this.paperScope}`);
      lines.push('Answer questions directly from the paper content above. Be concise and precise.');
      return lines.join('\n');
    },

    getFormattedMessages() {
      return [
        { role: 'system', content: this.getSystemPrompt() },
        ...this.conversationHistory
      ];
    },

    addSavedPaper(pd) { this.savedPapers.push(pd); },

    serialize() {
      return JSON.stringify({
        paperTitle:    this.paperTitle,
        paperAbstract: this.paperAbstract,
        paperScope:    this.paperScope,
        savedPapers:   this.savedPapers,
        conversationHistory: this.conversationHistory,
        currentTask:   this.currentTask,
        userPreferences: this.userPreferences
      });
    }
  };

  return memory;
}
