package cl.uct.ojociudadano.ui.profile

import cl.uct.ojociudadano.R
import org.junit.Assert.assertEquals
import org.junit.Test

class PasswordChangeValidationTest {
    @Test fun emptyFieldsHaveIndividualRequiredErrors() {
        assertEquals(
            PasswordChangeErrors(
                currentPassword = R.string.change_password_current_required,
                newPassword = R.string.change_password_new_required,
                confirmation = R.string.change_password_confirmation_required
            ),
            validatePasswordChange("", "", "")
        )
    }

    @Test fun fiveCharactersAreTooShortAndSixAreAccepted() {
        assertEquals(
            PasswordChangeErrors(newPassword = R.string.change_password_new_too_short),
            validatePasswordChange("anterior", "abcde", "abcde")
        )
        assertEquals(PasswordChangeErrors(), validatePasswordChange("anterior", "abcdef", "abcdef"))
    }

    @Test fun identicalPasswordsAreRejected() {
        assertEquals(
            PasswordChangeErrors(newPassword = R.string.change_password_new_unchanged),
            validatePasswordChange("abcdef", "abcdef", "abcdef")
        )
    }

    @Test fun mismatchedConfirmationHasItsOwnError() {
        assertEquals(
            PasswordChangeErrors(confirmation = R.string.change_password_confirmation_mismatch),
            validatePasswordChange("anterior", "abcdef", "abcdeg")
        )
    }

    @Test fun spacesCountTowardsLengthAndAreComparedLiterally() {
        assertEquals(PasswordChangeErrors(), validatePasswordChange("abcde", "abcde ", "abcde "))
        assertEquals(
            PasswordChangeErrors(confirmation = R.string.change_password_confirmation_mismatch),
            validatePasswordChange("anterior", " abcde", "abcde ")
        )
    }
}
