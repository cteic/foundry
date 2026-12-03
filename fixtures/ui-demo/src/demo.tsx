import { Text, Theme, View } from '@tamagui/core';
import { useState } from 'react';

import {
  Badge,
  Button,
  Card,
  Checkbox,
  CopyButton,
  Field,
  MonoValue,
  RadioGroup,
  RadioGroupItem,
  SelectField,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TabList,
  TabPanel,
  Tabs,
  TextAreaField,
} from '@cteic/ui-tamagui';

function isEmail(value: string): boolean {
  return /^\S+@\S+\.\S+$/.test(value);
}

const COUNTRIES = [
  { value: 'ie', label: 'Ireland' },
  { value: 'gb', label: 'United Kingdom' },
  { value: 'fr', label: 'France' },
];

function CountryField() {
  const [country, setCountry] = useState<string | undefined>(undefined);
  return (
    <View maxWidth={360}>
      <SelectField
        label="Country"
        hint="Where you live"
        options={COUNTRIES}
        value={country}
        onValueChange={setCountry}
        required
      />
    </View>
  );
}

function UpdatesCheckbox() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  return (
    <View maxWidth={360} gap="sm">
      <Checkbox
        label="Email me updates"
        hint="About once a month"
        checked={isSubscribed}
        onCheckedChange={setIsSubscribed}
      />
      <Checkbox label="I agree to the terms" required error="Agree to the terms to continue" />
      <Checkbox label="Archived" defaultChecked disabled />
    </View>
  );
}

function DeliveryGroup() {
  const [delivery, setDelivery] = useState<string | undefined>(undefined);
  return (
    <View maxWidth={360}>
      <RadioGroup
        label="Delivery"
        hint="Express arrives the next day"
        value={delivery}
        onValueChange={setDelivery}
        error={delivery === undefined ? 'Choose a delivery option' : undefined}
        required
      >
        <RadioGroupItem value="standard" label="Standard" />
        <RadioGroupItem value="express" label="Express" />
        <RadioGroupItem value="collect" label="Collect in store" disabled />
      </RadioGroup>
    </View>
  );
}

function SettingsSwitches() {
  const [isNotifying, setIsNotifying] = useState(true);
  return (
    <View maxWidth={360}>
      <Switch
        label="Notifications"
        hint="Sends a push message for each transfer"
        checked={isNotifying}
        onCheckedChange={setIsNotifying}
      />
      <Switch label="Beta features" disabled />
    </View>
  );
}

function AccountTabs() {
  return (
    <Tabs defaultValue="profile">
      <TabList label="Account sections">
        <Tab value="profile">Profile</Tab>
        <Tab value="billing">Billing</Tab>
        <Tab value="security">Security</Tab>
        <Tab value="archive" disabled>
          Archive
        </Tab>
      </TabList>
      <TabPanel value="profile">
        <Text fontFamily="body" fontSize="md" color="text">
          Your name and email address.
        </Text>
      </TabPanel>
      <TabPanel value="billing">
        <Text fontFamily="body" fontSize="md" color="text">
          Your card and past invoices.
        </Text>
      </TabPanel>
      <TabPanel value="security">
        <Text fontFamily="body" fontSize="md" color="text">
          Your password and signed-in devices.
        </Text>
      </TabPanel>
    </Tabs>
  );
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

const ADDRESS = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function AccountCard() {
  return (
    <Card title="Account" headingLevel={2}>
      <Stack direction="horizontal" gap="sm" align="center" shouldWrap>
        <Badge tone="success">Confirmed</Badge>
        <Badge tone="warning">Pending</Badge>
        <Badge tone="danger">Failed</Badge>
        <Badge tone="info">New</Badge>
        <Badge>Draft</Badge>
      </Stack>
      <Stack direction="horizontal" gap="sm" align="center" shouldWrap>
        <MonoValue value={ADDRESS} />
        <CopyButton value={ADDRESS} label="Copy address" />
      </Stack>
    </Card>
  );
}

function TransfersTable() {
  return (
    <Table caption="Recent transfers">
      <TableHead>
        <TableRow>
          <TableHeaderCell>Account</TableHeaderCell>
          <TableHeaderCell isNumeric>Amount</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableHeaderCell scope="row">Savings</TableHeaderCell>
          <TableCell isNumeric>120.00</TableCell>
          <TableCell>
            <Badge tone="success">Sent</Badge>
          </TableCell>
        </TableRow>
        <TableRow>
          <TableHeaderCell scope="row">Rent</TableHeaderCell>
          <TableCell isNumeric>1,450.00</TableCell>
          <TableCell>
            <Badge tone="warning">Pending</Badge>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

/** One screen that shows every component. Web and native share it. */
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
        <CountryField />
        <UpdatesCheckbox />
        <DeliveryGroup />
        <SettingsSwitches />
        <AccountTabs />
        <View maxWidth={360}>
          <TextAreaField label="Notes" hint="Up to 200 characters" rows={3} />
        </View>
        <AccountCard />
        <TransfersTable />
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
