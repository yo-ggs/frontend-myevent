import { useState } from "react";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText, Button, Field, LogoMark } from "../../components/ui";
import { colors, fonts, space } from "../../styles/theme";

type VerifyEmailRoute = RouteProp<
    { VerifyEmail: { email: string } },
    "VerifyEmail"
>;

export default function VerifyEmailScreen() {
    const navigation = useNavigation();
    const route = useRoute<VerifyEmailRoute>();
    const [email, setEmail] = useState(route.params?.email ?? "");

    const handleResend = () => {
        // TODO : appeler la route backend de renvoi de l'e-mail de validation
    };

    return (
        <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* En-tête : logo + nom + slogan */}
                    <View style={styles.header}>
                        <LogoMark size={48} />
                        <AppText variant="titleXL" style={styles.brand}>
                            myEvent
                        </AppText>
                        <AppText variant="small" style={styles.tagline}>
                            Toutes tes soirées, au même endroit.
                        </AppText>
                    </View>

                    {/* Espace réservé à l'illustration (ville + soleil) */}
                    <View style={styles.spacer} />

                    {/* Panneau du bas */}
                    <View style={styles.panel}>
                        <AppText variant="titleL" style={styles.title}>
                            Vérifiez vos e-mails
                        </AppText>

                        <AppText style={styles.body}>
                            Un lien de validation vient d'être envoyé à{" "}
                            {route.params?.email}. Cliquez dessus pour activer
                            votre compte.
                        </AppText>

                        <AppText variant="small" style={styles.hint}>
                            Rien reçu ? Vérifiez votre adresse :
                        </AppText>

                        <View style={styles.form}>
                            <Field
                                onDark
                                value={email}
                                onChangeText={setEmail}
                                placeholder="Adresse email"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                textContentType="emailAddress"
                            />
                            <Button
                                label="Renvoyer l'e-mail"
                                onPress={handleResend}
                            />
                        </View>

                        <View style={styles.footer}>
                            <AppText variant="small" style={styles.footerText}>
                                E-mail validé ?{" "}
                            </AppText>
                            <Text
                                style={styles.link}
                                accessibilityRole="link"
                                onPress={() => navigation.navigate("Login" as never)}
                            >
                                Se connecter
                            </Text>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: {
        flex: 1,
        // Couleur provisoire en attendant le fond dégradé + illustration
        backgroundColor: colors.solid,
    },
    flex: { flex: 1 },
    content: {
        flexGrow: 1,
        paddingHorizontal: space.xl,
        paddingTop: space.xxl,
        paddingBottom: space.xxl,
    },
    header: {
        alignItems: "center",
        gap: space.s,
    },
    brand: {
        color: colors.white,
        marginTop: space.s,
    },
    tagline: {
        color: colors.white,
        textAlign: "center",
    },
    spacer: {
        flex: 1,
        minHeight: 200,
    },
    panel: {
        gap: space.m,
    },
    title: {
        color: colors.white,
    },
    body: {
        color: colors.white,
    },
    hint: {
        color: colors.onPruneSecondary,
        marginTop: space.xs,
    },
    form: {
        gap: space.l,
        marginTop: space.xs,
    },
    footer: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        marginTop: space.s,
    },
    footerText: {
        color: colors.white,
    },
    link: {
        fontFamily: fonts.body,
        fontSize: 13,
        lineHeight: 18,
        color: colors.rose,
        textDecorationLine: "underline",
    },
});
