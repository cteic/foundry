Feature: Consumer forgets a step definition
  The preset fails generation, so an unwritten step never passes silently.

  Scenario: A step with no definition
    Given the number 3
    When nobody has written this step
