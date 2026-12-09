Feature: Consumer adds numbers
  The web suite is generated from this feature by playwright-bdd.

  Scenario: Two plus two
    Given the number 2
    When I add 2
    Then the total is 4
