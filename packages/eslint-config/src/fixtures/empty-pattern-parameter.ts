interface Fixtures {
  page: string;
}

type Step = (fixtures: Fixtures, value: number) => number;

export const addTwo: Step = ({}, value) => value + 2;
