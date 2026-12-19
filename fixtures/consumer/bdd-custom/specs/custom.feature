Feature: Consumer keeps features in a custom folder
  The preset reads features and steps from the folders a project names.

  Scenario: Three plus one
    Given the number 3
    When I add 1
    Then the total is 4
    And its "total.png" screenshot is kept in "e2e/__screenshots__/specs/custom.feature.spec.js"
    And the test was generated in ".features-gen/nested/specs"
