import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet } from "react-native";
import { AppText, Button, Screen } from "../../components/ui";

type VerifyEmailRoute = RouteProp<
    { VerifyEmail: { email: string } },
    "VerifyEmail"
>;

export default function VerifyEmailScreen() {
    const navigation = useNavigation();
    const route = useRoute<VerifyEmailRoute>();
    const { email } = route.params;

    return (
        <Screen style={styles.container} gap={16}>
            <AppText variant="titleL" style={styles.centered}>
                Vérifie ton adresse email
            </AppText>

            <AppText style={styles.centered}>
                Adresse à confirmer : {email}
            </AppText>

            <Button
                label="Retour"
                variant="verre"
                onPress={() => navigation.goBack()}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        justifyContent: "center",
    },
    centered: {
        textAlign: "center",
    },
});