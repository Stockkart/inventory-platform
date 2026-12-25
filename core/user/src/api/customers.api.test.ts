import { describe, expect, it } from 'vitest';
import { contactNotSavedMessage } from './customers.api';

describe('contactNotSavedMessage', () => {
  it('says nothing when everything typed was saved', () => {
    expect(contactNotSavedMessage({})).toBeNull();
    expect(contactNotSavedMessage({ emailNotSaved: null, phoneNotSaved: null })).toBeNull();
  });

  it('names what was not saved', () => {
    expect(contactNotSavedMessage({ emailNotSaved: true })).toBe("This email couldn't be saved");
    expect(contactNotSavedMessage({ phoneNotSaved: true })).toBe("This phone couldn't be saved");
    expect(contactNotSavedMessage({ emailNotSaved: true, phoneNotSaved: true })).toBe(
      "This email couldn't be saved. This phone couldn't be saved",
    );
  });
});
