import { Text, Theme, View } from '@tamagui/core';
import { useState } from 'react';

import { Button, Field } from '@cteic/ui-tamagui';

function isEmail(value: string): boolean {
  return /^\S+@\S+\.\S+$/.test(value);
}

function ButtonRow() {
  const [saved, setSaved] = useState(0);

  return (
    <>
      <View flexDirection="row" flexWrap="wrap" gap="sm">
        <Button
          onPress={() => {
            setSaved((count) => count + 1);
          }}
        >
          Save
        </Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="ghost">Skip</Button>
        <Button variant="danger">Delete</Button>
        <Button size="sm">Small</Button>
        <Button disabled>Disabled</Button>
      </View>
      <Text fontFamily="body" fontSize="sm" color="textMuted">
        {`Saved ${String(saved)} times`}
      </Text>
    </>
  );
}

function EmailField() {
  const [email, setEmail] = useState('');
  const hasError = email !== '' && !isEmail(email);

  return (
    <View maxWidth={360}>
      <Field
        label="Email"
        hint="We never share it"
        error={hasError ? 'Enter an email address' : undefined}
        required
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
      />
    </View>
  );
}

/** One screen that shows every Button variant and a Field in each state. Web and native share it. */
export function Demo() {
  const [isDark, setIsDark] = useState(false);

  return (
    <Theme name={isDark ? 'dark' : 'light'}>
      <View flex={1} backgroundColor="bg" padding="lg" gap="lg">
        <Text fontFamily="body" fontSize="lg" color="text">
          Button and Field on Tamagui
        </Text>
        <ButtonRow />
        <EmailField />
        <View flexDirection="row">
          <Button
            variant="secondary"
            onPress={() => {
              setIsDark((value) => !value);
            }}
          >
            {isDark ? 'Use light theme' : 'Use dark theme'}
          </Button>
        </View>
      </View>
    </Theme>
  );
}
