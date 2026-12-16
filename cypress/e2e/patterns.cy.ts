describe('Patterns', () => {
  beforeEach(() => {
    cy.visit('');
  });

  it('should change pattern on runtime using the binding', () => {
    cy.get('#change-pattern')
      .clear()
      .type('^[0-9]{1,5}$', { parseSpecialCharSequences: false });

    cy.get('#pattern-binding')
      .type('112345556')
      .should('have.value', '11234')
      .clear();

    cy.get('#change-pattern')
      .clear()
      .type('^[1-2]+$');

    cy.get('#pattern-binding')
      .type('515.26789.2')
      .should('have.value', '122')
      .clear();

    cy.get('#change-pattern').clear()

    cy.get('#pattern-binding')
      .type('112345556')
      .should('have.value', '112345556')
      .clear();
  });

  it('should enforce the current pattern when pasting', () => {
    cy.get('#change-pattern')
      .clear()
      .type('[1-2]+', { parseSpecialCharSequences: false });

    const dt = new DataTransfer();
    dt.setData('text/plain', '515.26789.2');
    const pasteEvent = new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
    });

    cy.get('#pattern-binding').then(($el) => {
      $el[0].dispatchEvent(pasteEvent);
    });
    cy.get('#pattern-binding').should('have.value', '122');
  });

  it('if pattern is empty, should allow any numeric input', () => {
    cy.get('#pattern-binding')
      .type('112345556')
      .should('have.value', '112345556')
      .clear();
  });
});
