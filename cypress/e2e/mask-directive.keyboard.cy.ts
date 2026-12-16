describe('Keyboard Typing', () => {
  beforeEach(() => {
    cy.visit('#/mask');
  });

  it('should only allow pattern', () => {
    cy.get('#org-dept')
      .type('1s-2d 4d*(,.3')
      .should('have.value', '12')
      .type('-')
      .should('have.value', '12-')
      .type('-')
      .should('have.value', '12-')
      .type('0-0')
      .should('have.value', '12-00')
      .type('0-0')
      .should('have.value', '12-0000')
      .type('0-0')
      .should('have.value', '12-0000')
      .clear();
  });

  it('should work with arrow keys', () => {
    cy.get('#org-dept')
      .type('12-0000')
      .should('have.value', '12-0000')
      .type('{leftarrow}{leftarrow}{leftarrow}{leftarrow}{backspace}')
      .should('have.value', '120000')
      .type('0-0')
      .should('have.value', '12-0000')
      .clear();
  });

  it('should filter pasted text using the input pattern', () => {
    const dt = new DataTransfer();
    dt.setData('text/plain', '1a2-000x0');
    const pasteEvent = new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
    });

    cy.get('#org-dept').then(($el) => {
      $el[0].dispatchEvent(pasteEvent);
    });
    cy.get('#org-dept').should('have.value', '12-0000');
  });
});
