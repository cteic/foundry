Feature: Consumer adds numbers
  The same feature drives the web suite through playwright-bdd and names
  the Maestro flow in .maestro/consumer.yaml.

  Scenario: Two plus two
    Given the number 2
    When I add 2
    Then the total is 4
    And its "total.png" screenshot is kept in "e2e/__screenshots__/e2e/features/consumer.feature.spec.js"
