// Compiled by `pnpm typecheck` under the strict React preset, with exactOptionalPropertyTypes on.
// A consumer often passes a value that may be undefined straight through, such as a form
// library's error. Every optional prop must accept an explicit undefined.
import {
  AnnouncerProvider,
  Badge,
  Button,
  Card,
  CopyButton,
  Field,
  Link,
  MonoValue,
  SelectField,
  Stack,
  StatTile,
  TabBar,
  TabBarItem,
  Table,
  TableCell,
  TableHeaderCell,
  TextAreaField,
} from '@cteic/ui';

export interface PassThroughProps {
  text: string | undefined;
  count: number | undefined;
  flag: boolean | undefined;
}

export function PassThrough({ text, count, flag }: PassThroughProps) {
  return (
    <Stack direction={undefined} gap={undefined} align={undefined} shouldWrap={flag}>
      <Button variant={undefined} size={undefined}>
        Save
      </Button>
      <Button variant="quiet">Details</Button>
      <Badge tone={undefined}>Healthy</Badge>
      <Badge tone="accent">Pro</Badge>
      <Link href={text}>Pricing</Link>
      <StatTile label="Balance" value="42.00" hint={text} />
      <TabBar aria-label="Main">
        <TabBarItem href="/" label="Home" icon={undefined} isActive={flag} />
        <TabBarItem label="Activity" isActive={undefined} onClick={undefined} />
      </TabBar>
      <Card title={text} headingLevel={undefined}>
        <Field label="Email" hint={text} error={text} />
        <TextAreaField label="Notes" hint={text} error={text} />
        <SelectField label="Network" hint={text} error={text}>
          <option value="main">Main</option>
        </SelectField>
      </Card>
      <MonoValue value="0x71c7656ec7ab88b098defb751b7401b5f6d8976f" head={count} tail={count} />
      <AnnouncerProvider>
        <CopyButton
          value="0x71c7"
          label={text}
          context={text}
          copiedMessage={text}
          failedMessage={text}
          resetAfterMs={count}
          copy={undefined}
        />
      </AnnouncerProvider>
      <Table caption="Outputs">
        <tbody>
          <tr>
            <TableHeaderCell scope={undefined} isNumeric={flag}>
              0
            </TableHeaderCell>
            <TableCell isNumeric={undefined}>1,200</TableCell>
          </tr>
        </tbody>
      </Table>
    </Stack>
  );
}
